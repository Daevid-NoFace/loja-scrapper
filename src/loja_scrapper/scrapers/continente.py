"""Continente (continente.pt) — SFCC storefront."""

from __future__ import annotations

import json
import logging

from ..normalize import compute_unit_price, parse_price_per_unit
from .base import SFCCScraper

log = logging.getLogger(__name__)


class ContinenteScraper(SFCCScraper):
    store = "continente"
    base_url = "https://www.continente.pt"
    site_id = "Sites-continente-Site"
    locale = "default"
    category_slugs = [
        "frescos",
        "mercearia",
        "laticinios-e-ovos",
        "congelados",
        "bebidas-e-garrafeira",
        "limpeza",
        "beleza-e-higiene",
        "bio-e-saudavel",
        "bebe",
        "animais",
    ]

    def parse_tiles(self, html: str) -> list[dict]:
        out = []
        for tile in self.soup(html).select("[data-product-tile-impression]"):
            try:
                info = json.loads(tile["data-product-tile-impression"])
            except (json.JSONDecodeError, KeyError):
                continue
            pid = str(info.get("id") or "").strip()
            name = (info.get("name") or "").strip()
            if not pid or not name:
                continue

            price = info.get("price")
            price = float(price) if price is not None else None

            # Regular price when the product is on promo (struck-through).
            list_price = None
            promo_price = None
            promo_text = None
            strike = tile.select_one(".pwc-tile--price-secondary .strike-through, .strike-through .value")
            if strike:
                list_price = self.parse_price_text(strike.get_text())
            badge = tile.select_one("[class*='badge'], .pwc-discount-amount, .pwc-tile--promo")
            if badge:
                promo_text = " ".join(badge.get_text(" ").split()) or None
            if list_price and price and price < list_price:
                promo_price = price
            else:
                list_price = price

            # Unit price label, e.g. "€0,90 /lt".
            unit_price = unit = None
            ppu_el = tile.select_one(".pwc-tile--price-secondary")
            if ppu_el:
                parsed = parse_price_per_unit(ppu_el.get_text(" "))
                if parsed:
                    unit_price, unit = parsed

            quantity = None
            qty_el = tile.select_one(".pwc-tile--quantity")
            if qty_el:
                quantity = " ".join(qty_el.get_text(" ").split()) or None
            if unit_price is None:
                unit_price, unit, qty_match = compute_unit_price(price, f"{name} {quantity or ''}")
                quantity = quantity or qty_match

            link = tile.select_one("a[href*='.html'], a.pwc-tile--description, a")
            url = link["href"] if link and link.has_attr("href") else None
            if url and url.startswith("/"):
                url = self.base_url + url

            out.append(
                {
                    "store_product_id": pid,
                    "name": name,
                    "brand": info.get("brand") or None,
                    "category": info.get("category") or None,
                    "price": price,
                    "list_price": list_price,
                    "promo_price": promo_price,
                    "promo_text": promo_text,
                    "unit_price": unit_price,
                    "unit": unit,
                    "quantity": quantity,
                    "url": url,
                    "image_url": self.tile_image(tile),
                    "ean": None,
                }
            )
        return out
