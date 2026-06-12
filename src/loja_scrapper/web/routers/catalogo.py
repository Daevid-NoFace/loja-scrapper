"""Product catalog search / browse."""

from __future__ import annotations

import sqlite3

from fastapi import APIRouter, Depends, Query

from ..deps import clean_stores, get_db
from ..queries import browse_products, search_products

router = APIRouter(prefix="/api", tags=["catalogo"])


@router.get("/catalogo")
def catalogo(
    q: str = Query("", max_length=200),
    stores: str = Query(""),
    promos: bool = False,
    limit: int = Query(200, ge=1, le=500),
    conn: sqlite3.Connection = Depends(get_db),
) -> dict:
    store_list = clean_stores([s for s in stores.split(",") if s])
    if q.strip():
        items = search_products(conn, q, store_list, promos, limit)
    else:
        items = browse_products(conn, store_list, promos, limit)
    return {"count": len(items), "items": items}
