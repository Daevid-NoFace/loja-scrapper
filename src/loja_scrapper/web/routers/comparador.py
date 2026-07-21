"""Cross-store price comparison — best €/unit wins."""

from __future__ import annotations

import re
import sqlite3
from collections import Counter

from fastapi import APIRouter, Depends, Query

from ..deps import VALID_STORES, get_db
from ..queries import search_products

router = APIRouter(prefix="/api", tags=["comparador"])

# Size tokens (1l, 500g, 1kg…) are stripped so every store gets a fair search.
_SIZE = re.compile(r"\d+[.,]?\d*\s*(l|lt|ml|cl|kg|g|gr|un)?", re.I)

# Tie-break when two units are equally common: mass first, then volume, then count.
_UNIT_RANK = {"kg": 0, "L": 1, "un": 2}


def _pick_best(pool: list[dict]) -> tuple[dict | None, str | None]:
    """Cheapest candidate, compared only against its own unit.

    €/un, €/kg and €/L are different scales, so a raw ``min`` over the pool lets
    a 1,57 €/un minimum-order price beat every real €/kg row. Rank within the
    unit most of the candidates share instead: "frango" resolves to €/kg,
    "ovos" to €/un, without hardcoding either.
    """
    priced = [r for r in pool if r.get("unit_price") is not None and r.get("unit")]
    if not priced:
        return None, None
    counts = Counter(r["unit"] for r in priced)
    unit = min(counts, key=lambda u: (-counts[u], _UNIT_RANK.get(u, 9), u))
    return min((r for r in priced if r["unit"] == unit), key=lambda r: r["unit_price"]), unit


@router.get("/comparador")
def comparador(
    q: str = Query("", max_length=200),
    conn: sqlite3.Connection = Depends(get_db),
) -> dict:
    raw = q.strip()
    if not raw:
        return {"query_used": "", "columns": [], "best": None, "best_unit": None}

    query_used = " ".join(t for t in raw.split() if not _SIZE.fullmatch(t)) or raw

    columns = [
        {"store": store, "items": search_products(conn, query_used, [store], False, limit=5)}
        for store in VALID_STORES
    ]

    pool = search_products(conn, query_used, list(VALID_STORES), False, limit=20)
    best, best_unit = _pick_best(pool)

    return {
        "query_used": query_used,
        "columns": columns,
        "best": best,
        "best_unit": best_unit,
    }
