"""Auchan (auchan.pt) — SFCC storefront."""

from __future__ import annotations

import json
import logging

from ..normalize import compute_unit_price, parse_price_per_unit, parse_weight_kg
from .base import SFCCScraper

log = logging.getLogger(__name__)


def _min_weight_kg(root, info: dict) -> float | None:
    """Minimum saleable weight (kg) for a loose/weighed item, else None.

    Auchan sells meat, fish and produce by weight but quotes the tile price for
    the *minimum order* rather than per kg: chicken breast reads ``1.57 €/un``
    for a 250 g minimum while the shelf price is 6,29 €/kg. The ``avg-weight``
    span is what marks a tile as weighed — packaged goods don't carry it — and
    the GTM blob already normalises that minimum to kg, so it is the divisor.
    """
    if root is None or not root.select_one(".auc-measures--avg-weight"):
        return None
    try:
        qty = float(str(info.get("quantity", "")).replace(",", "."))
    except ValueError:
        qty = 0.0
    if qty > 0:
        return qty
    # GTM quantity missing/zero — fall back to the human label ("Quant. Mínima = 250g").
    return parse_weight_kg(root.select_one(".auc-measures--avg-weight").get_text(" "))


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
            unit_price = unit = quantity = None

            min_kg = _min_weight_kg(root, info)
            if min_kg and price is not None:
                # Weighed item: rebase everything onto €/kg, the figure the store
                # actually shows on the product page. The tile's own "€/un" label
                # is the minimum-order price and must be ignored here.
                unit_price = round(price / min_kg, 4)
                unit = "kg"
                # "min " prefix on purpose: elsewhere `quantity` holds a package
                # size ("2 kg"), which is shape-identical to a minimum weight but
                # means the opposite. The tag is what the UI keys off.
                quantity = f"min {min_kg:g} kg"
                # Currency columns stay at cent precision — only unit_price, the
                # ranking key, keeps the extra digits.
                price = round(unit_price, 2)
                if promo_price is not None:
                    promo_price = round(promo_price / min_kg, 2)
                if list_price is not None:
                    list_price = round(list_price / min_kg, 2)
            else:
                ppu_el = root.select_one(".auc-measures--price-per-unit") if root else None
                if ppu_el:
                    parsed = parse_price_per_unit(ppu_el.get_text(" "))
                    if parsed:
                        unit_price, unit = parsed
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
