"""Shared scraper for Salesforce Commerce Cloud (Demandware) storefronts.

Continente, Auchan and Pingo Doce all run SFCC, exposing the same
``Search-UpdateGrid`` controller that returns an HTML fragment of product
tiles. Subclasses provide the site coordinates, the category list and a
tile parser.
"""

from __future__ import annotations

import logging
import re
import time
from abc import ABC, abstractmethod
from collections.abc import Iterator

import httpx
from bs4 import BeautifulSoup

log = logging.getLogger(__name__)

USER_AGENT = (
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
    "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36"
)

_CGID_RE = re.compile(r"cgid=([a-zA-Z0-9_-]+)")


class SFCCScraper(ABC):
    store: str
    base_url: str
    site_id: str
    locale: str = "default"
    page_size: int = 36
    # Either explicit cgids, or SEO slugs resolved to cgids at runtime.
    category_cgids: list[str] = []
    category_slugs: list[str] = []
    slug_prefix: str = ""  # e.g. "/pt" for Auchan

    def __init__(self, min_interval: float = 1.0, max_products: int | None = None):
        self.min_interval = min_interval
        self.max_products = max_products
        self._last_request = 0.0
        self.client = httpx.Client(
            headers={
                "User-Agent": USER_AGENT,
                "Accept": "text/html,application/xhtml+xml,*/*;q=0.8",
                "Accept-Language": "pt-PT,pt;q=0.9",
            },
            timeout=30,
            follow_redirects=True,
        )

    # ------------------------------------------------------------------ http

    def get(self, url: str, params: dict | None = None) -> httpx.Response | None:
        """Rate-limited GET with exponential backoff. Returns None on 404."""
        for attempt in range(4):
            wait = self.min_interval - (time.monotonic() - self._last_request)
            if wait > 0:
                time.sleep(wait)
            self._last_request = time.monotonic()
            try:
                resp = self.client.get(url, params=params)
            except httpx.HTTPError as e:
                log.warning("%s: %s (attempt %d)", url, e, attempt + 1)
                time.sleep(2**attempt)
                continue
            if resp.status_code == 200:
                return resp
            if resp.status_code == 404:
                return None
            log.warning("%s -> HTTP %d (attempt %d)", url, resp.status_code, attempt + 1)
            time.sleep(2**attempt * 5)
        raise RuntimeError(f"giving up on {url} after retries")

    # ------------------------------------------------------------ categories

    def resolve_cgid(self, slug: str) -> str | None:
        """Fetch the SEO category page and pull the cgid used by its grid."""
        resp = self.get(f"{self.base_url}{self.slug_prefix}/{slug}/")
        if resp is not None:
            m = _CGID_RE.search(resp.text)
            if m:
                return m.group(1)
        # Landing pages (Page Designer) carry no grid; often the slug itself
        # is a valid cgid — probe it directly.
        html = self.grid_page(slug, 0)
        if html and self.parse_tiles(html):
            return slug
        log.warning("[%s] could not resolve category: %s", self.store, slug)
        return None

    def cgids(self) -> list[str]:
        from .. import config

        if self.category_cgids:
            available = self.category_cgids
            config.record_available(self.store, available)
            disabled = config.disabled_for(self.store)
            return [c for c in available if c not in disabled]

        config.record_available(self.store, self.category_slugs)
        disabled = config.disabled_for(self.store)
        out = []
        for slug in self.category_slugs:
            if slug in disabled:
                log.info("[%s] %s disabled by config, skipping", self.store, slug)
                continue
            cgid = self.resolve_cgid(slug)
            if cgid:
                log.info("[%s] %s -> cgid=%s", self.store, slug, cgid)
                out.append(cgid)
        return out

    # -------------------------------------------------------------- scraping

    def grid_page(self, cgid: str, start: int) -> str | None:
        url = (
            f"{self.base_url}/on/demandware.store/{self.site_id}/{self.locale}"
            f"/Search-UpdateGrid"
        )
        resp = self.get(url, params={"cgid": cgid, "start": start, "sz": self.page_size})
        return resp.text if resp is not None else None

    def iter_products(self) -> Iterator[dict]:
        """Yield product dicts across all categories, deduped by product id."""
        seen: set[str] = set()
        for cgid in self.cgids():
            log.info("[%s] category %s", self.store, cgid)
            start = 0
            stale_pages = 0
            # Tile counts are unreliable (ads/malformed tiles shrink a full
            # page), so only an empty page or repeated no-new-product pages
            # end a category.
            while start <= 30000:
                html = self.grid_page(cgid, start)
                if not html:
                    break
                tiles = self.parse_tiles(html)
                if not tiles:
                    break
                fresh = 0
                for p in tiles:
                    pid = p["store_product_id"]
                    if pid in seen:
                        continue
                    seen.add(pid)
                    fresh += 1
                    yield p
                    if self.max_products and len(seen) >= self.max_products:
                        log.info("[%s] hit max_products=%d", self.store, self.max_products)
                        return
                stale_pages = stale_pages + 1 if fresh == 0 else 0
                if stale_pages >= 2:
                    break
                start += self.page_size

    @abstractmethod
    def parse_tiles(self, html: str) -> list[dict]:
        """Parse a grid fragment into product dicts (see db.upsert_product keys)."""

    # --------------------------------------------------------------- helpers

    @staticmethod
    def soup(html: str) -> BeautifulSoup:
        return BeautifulSoup(html, "lxml")

    def tile_image(self, tile) -> str | None:
        """First real product image in a tile (skips SVG labels/wishlist icons).

        SFCC tiles lazy-load the photo into ``data-src`` and leave ``src`` as a
        blank/placeholder, so prefer ``data-src``. Relative URLs are absolutised.
        """
        for im in tile.select("img"):
            src = (im.get("data-src") or im.get("src") or "").strip()
            if not src or ".svg" in src.lower():
                continue
            if src.startswith("//"):
                return "https:" + src
            if src.startswith("/"):
                return self.base_url + src
            return src
        return None

    @staticmethod
    def parse_price_text(text: str | None) -> float | None:
        """'0,90€' / '€1.05' / '1 234,56 €' -> float."""
        if not text:
            return None
        if "," in text:
            # European format: dot/space = thousands, comma = decimals.
            m = re.search(r"(\d+(?:[.\s]\d{3})*,\d+|\d+)", text)
            if not m:
                return None
            val = m.group(1).replace(" ", "").replace(".", "").replace(",", ".")
        else:
            m = re.search(r"(\d+(?:\.\d+)?)", text)
            if not m:
                return None
            val = m.group(1)
        try:
            return float(val)
        except ValueError:
            return None

    def close(self) -> None:
        self.client.close()
