"""Cross-store price comparison — best €/unit wins."""

from __future__ import annotations

import re
import sqlite3

from fastapi import APIRouter, Depends, Query

from ..deps import VALID_STORES, get_db
from ..queries import search_products

router = APIRouter(prefix="/api", tags=["comparador"])

# Size tokens (1l, 500g, 1kg…) are stripped so every store gets a fair search.
_SIZE = re.compile(r"\d+[.,]?\d*\s*(l|lt|ml|cl|kg|g|gr|un)?", re.I)


@router.get("/comparador")
def comparador(
    q: str = Query("", max_length=200),
    conn: sqlite3.Connection = Depends(get_db),
) -> dict:
    raw = q.strip()
    if not raw:
        return {"query_used": "", "columns": [], "best": None}

    query_used = " ".join(t for t in raw.split() if not _SIZE.fullmatch(t)) or raw

    columns = [
        {"store": store, "items": search_products(conn, query_used, [store], False, limit=5)}
        for store in VALID_STORES
    ]

    pool = search_products(conn, query_used, list(VALID_STORES), False, limit=20)
    priced = [r for r in pool if r.get("unit_price") is not None]
    best = min(priced, key=lambda r: r["unit_price"]) if priced else None

    return {"query_used": query_used, "columns": columns, "best": best}
