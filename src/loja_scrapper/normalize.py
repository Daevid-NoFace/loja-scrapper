"""Quantity parsing and unit-price normalization for product names/labels."""

from __future__ import annotations

import re
import unicodedata

# Base units we normalize to: kg, L, un
_UNIT_FACTORS: dict[str, tuple[str, float]] = {
    "kg": ("kg", 1.0),
    "g": ("kg", 0.001),
    "gr": ("kg", 0.001),
    "mg": ("kg", 0.000001),
    "l": ("L", 1.0),
    "lt": ("L", 1.0),
    "cl": ("L", 0.01),
    "ml": ("L", 0.001),
    "un": ("un", 1.0),
    "uni": ("un", 1.0),
    "unid": ("un", 1.0),
    "unidades": ("un", 1.0),
    "doses": ("un", 1.0),
    "saquetas": ("un", 1.0),
    "capsulas": ("un", 1.0),
}

_UNITS_ALT = "|".join(sorted(_UNIT_FACTORS, key=len, reverse=True))

# "6 x 1.5 L", "4x125 g"
_MULTI_RE = re.compile(
    rf"(\d+)\s*[xX]\s*(\d+(?:[.,]\d+)?)\s*({_UNITS_ALT})\b", re.IGNORECASE
)
# "1.5 L", "500 g", "75 cl"
_SINGLE_RE = re.compile(rf"(\d+(?:[.,]\d+)?)\s*({_UNITS_ALT})\b", re.IGNORECASE)

# "0,86 €/Lt", "2.49€/kg", "1,99 € / Kg"
_PPU_RE = re.compile(
    rf"(\d+(?:[.,]\d+)?)\s*€\s*/\s*({_UNITS_ALT})\b", re.IGNORECASE
)


def _to_float(s: str) -> float:
    return float(s.replace(",", "."))


def strip_accents(text: str) -> str:
    return "".join(
        c for c in unicodedata.normalize("NFKD", text) if not unicodedata.combining(c)
    )


def parse_quantity(text: str | None) -> tuple[float, str, str] | None:
    """Extract (quantity_in_base_unit, base_unit, matched_text) from a product name.

    Returns None when no quantity is found.
    """
    if not text:
        return None
    plain = strip_accents(text)

    m = _MULTI_RE.search(plain)
    if m:
        count, qty, unit = int(m.group(1)), _to_float(m.group(2)), m.group(3).lower()
        base, factor = _UNIT_FACTORS[unit]
        return (count * qty * factor, base, m.group(0))

    m = _SINGLE_RE.search(plain)
    if m:
        qty, unit = _to_float(m.group(1)), m.group(2).lower()
        base, factor = _UNIT_FACTORS[unit]
        return (qty * factor, base, m.group(0))

    return None


def parse_price_per_unit(text: str | None) -> tuple[float, str] | None:
    """Parse a '€/unit' label like '0,86 €/Lt' into (price_per_base_unit, base_unit)."""
    if not text:
        return None
    m = _PPU_RE.search(strip_accents(text))
    if not m:
        return None
    price, unit = _to_float(m.group(1)), m.group(2).lower()
    base, factor = _UNIT_FACTORS[unit]
    if factor == 0:
        return None
    # price per <unit> -> price per base unit (e.g. €/cl -> €/L is price / 0.01)
    return (price / factor, base)


def parse_weight_kg(text: str | None) -> float | None:
    """Weight in kg from a label like 'Quant. Mínima = 250g' or '1.3Kg'.

    Used as a fallback when a store reports the minimum saleable weight only as
    display text. Returns None unless the parsed quantity is a mass.
    """
    parsed = parse_quantity(text)
    if not parsed:
        return None
    qty, base, _ = parsed
    return qty if base == "kg" and qty > 0 else None


def compute_unit_price(
    price: float | None, name: str | None
) -> tuple[float | None, str | None, str | None]:
    """Derive (unit_price, base_unit, quantity_text) from price + product name."""
    if price is None:
        return (None, None, None)
    parsed = parse_quantity(name)
    if not parsed:
        return (None, None, None)
    qty, base, matched = parsed
    if qty <= 0:
        return (None, None, matched)
    return (round(price / qty, 4), base, matched)
