"""Pingo Doce (pingodoce.pt, ex-Mercadão) — SFCC storefront."""

from __future__ import annotations

import json
import logging
import re

from ..normalize import compute_unit_price, parse_price_per_unit
from .base import SFCCScraper

log = logging.getLogger(__name__)

# Top-level cgids look like "ec_bebidas_1400"; deeper levels append segments
# ("ec_aguas_1400_100"). We discover top-level ones from the homepage.
_TOP_CGID_RE = re.compile(r"cgid=(ec_[a-z0-9]+_\d+)(?![\d_])")


class PingoDoceScraper(SFCCScraper):
    store = "pingo-doce"
    base_url = "https://www.pingodoce.pt"
    site_id = "Sites-pingo-doce-Site"
    locale = "default"

    def cgids(self) -> list[str]:
        from .. import config

        resp = self.get(self.base_url + "/")
        if resp is None:
            return []
        found = sorted(set(_TOP_CGID_RE.findall(resp.text)))
        log.info("[%s] discovered %d top-level categories", self.store, len(found))
        config.record_available(self.store, found)
        disabled = config.disabled_for(self.store)
        return [c for c in found if c not in disabled]

    def parse_tiles(self, html: str) -> list[dict]:
        out = []
        for tile in self.soup(html).select("[data-pid][data-gtm-info]"):
            try:
                info = json.loads(tile["data-gtm-info"])
            except (json.JSONDecodeError, KeyError):
                continue
            items = info.get("items") or [{}]
            item = items[0]
            pid = str(tile.get("data-pid") or item.get("item_id") or "").strip()
            name = (item.get("item_name") or "").strip()
            if not pid or not name:
                continue

            price = info.get("value")
            price = float(price) if price is not None else None
            discount = float(item.get("discount") or 0)
            promo_price = None
            list_price = price
            if price is not None and discount > 0:
                promo_price = price
                list_price = round(price + discount, 2)

            categories = [
                item.get(k)
                for k in ("item_category", "item_category2", "item_category3")
                if item.get(k)
            ]

            unit_price = unit = None
            ppu_el = tile.select_one("[class*='unit'], [class*='per-']")
            if ppu_el:
                parsed = parse_price_per_unit(ppu_el.get_text(" "))
                if parsed:
                    unit_price, unit = parsed
            quantity = None
            if unit_price is None:
                unit_price, unit, quantity = compute_unit_price(price, name)

            url = tile.get("data-product-url") or tile.get("data-href")
            if not url:
                link = tile.select_one("a[href*='.html']")
                url = link["href"] if link and link.has_attr("href") else None
            if url and url.startswith("/"):
                url = self.base_url + url

            out.append(
                {
                    "store_product_id": pid,
                    "name": name,
                    "brand": item.get("item_brand") or None,
                    "category": "/".join(c.strip() for c in categories) or None,
                    "price": price,
                    "list_price": list_price,
                    "promo_price": promo_price,
                    "promo_text": None,
                    "unit_price": unit_price,
                    "unit": unit,
                    "quantity": quantity,
                    "url": url,
                    "image_url": self.tile_image(tile),
                    "ean": None,
                }
            )
        return out
