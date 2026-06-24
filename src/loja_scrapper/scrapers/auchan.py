"""Auchan (auchan.pt) — SFCC storefront."""

from __future__ import annotations

import json
import logging

from ..normalize import compute_unit_price, parse_price_per_unit
from .base import SFCCScraper

log = logging.getLogger(__name__)


class AuchanScraper(SFCCScraper):
    store = "auchan"
    base_url = "https://www.auchan.pt"
    site_id = "Sites-AuchanPT-Site"
    locale = "pt_PT"
    slug_prefix = "/pt"
    category_slugs = [
        "alimentacao",
        "produtos-frescos",
        "bebidas-e-garrafeira",
        "limpeza",
        "beleza-e-higiene",
        "o-mundo-do-bebe",
        "animais",
    ]

    def parse_tiles(self, html: str) -> list[dict]:
        out = []
        seen_in_page: set[str] = set()
        for tile in self.soup(html).select("[data-gtm-new]"):
            try:
                info = json.loads(tile["data-gtm-new"])
            except (json.JSONDecodeError, KeyError):
                continue
            pid = str(info.get("item_id") or "").strip()
            name = (info.get("item_name") or "").strip()
            if not pid or not name or pid in seen_in_page:
                continue
            seen_in_page.add(pid)

            price = self.parse_price_text(str(info.get("price", "")))
            discount = self.parse_price_text(str(info.get("discount", ""))) or 0.0
            promo_price = None
            list_price = price
            if price is not None and discount > 0:
                promo_price = price
                list_price = round(price + discount, 2)

            categories = [
                info.get(k)
                for k in ("item_category", "item_category2", "item_category3", "item_category4")
                if info.get(k)
            ]

            root = tile if tile.has_attr("class") else tile.parent
            unit_price = unit = None
            ppu_el = root.select_one(".auc-measures--price-per-unit") if root else None
            if ppu_el:
                parsed = parse_price_per_unit(ppu_el.get_text(" "))
                if parsed:
                    unit_price, unit = parsed
            quantity = None
            if unit_price is None:
                unit_price, unit, quantity = compute_unit_price(price, name)

            link = root.select_one("a[href*='.html']") if root else None
            url = link["href"] if link and link.has_attr("href") else None
            if url and url.startswith("/"):
                url = self.base_url + url

            out.append(
                {
                    "store_product_id": pid,
                    "name": name,
                    "brand": info.get("item_brand") or None,
                    "category": "/".join(categories) or None,
                    "price": price,
                    "list_price": list_price,
                    "promo_price": promo_price,
                    "promo_text": None,
                    "unit_price": unit_price,
                    "unit": unit,
                    "quantity": quantity,
                    "url": url,
                    "image_url": self.tile_image(root or tile),
                    "ean": None,
                }
            )
        return out
