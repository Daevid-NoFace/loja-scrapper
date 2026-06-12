"""Price-history search + time series."""

from __future__ import annotations

import sqlite3

from fastapi import APIRouter, Depends, Query

from ..deps import VALID_STORES, get_db
from ..queries import rows, search_products

router = APIRouter(prefix="/api/historico", tags=["historico"])


def _label(store: str, name: str) -> str:
    return f"{store} · {name[:40]}…"


@router.get("/search")
def search(
    q: str = Query("", max_length=200),
    limit: int = Query(30, ge=1, le=100),
    conn: sqlite3.Connection = Depends(get_db),
) -> list[dict]:
    if not q.strip():
        return []
    hits = search_products(conn, q, list(VALID_STORES), False, limit)
    return [
        {"id": h["id"], "store": h["store"], "name": h["name"], "label": _label(h["store"], h["name"])}
        for h in hits
    ]


@router.get("/series")
def series(
    ids: str = Query(""),
    conn: sqlite3.Connection = Depends(get_db),
) -> dict:
    id_list = []
    for tok in ids.split(","):
        tok = tok.strip()
        if tok.isdigit():
            id_list.append(int(tok))
    id_list = id_list[:5]  # enforce ≤5 series
    if not id_list:
        return {"series": []}

    placeholders = ",".join("?" * len(id_list))
    points = rows(
        conn,
        f"""SELECT h.product_id AS id, h.recorded_at AS t,
                   COALESCE(h.promo_price, h.price) AS price,
                   p.store AS store, p.name AS name
            FROM price_history h JOIN products p ON p.id = h.product_id
            WHERE h.product_id IN ({placeholders})
                  AND COALESCE(h.promo_price, h.price) IS NOT NULL
            ORDER BY h.recorded_at""",
        tuple(id_list),
    )

    by_id: dict[int, dict] = {}
    for r in points:
        s = by_id.setdefault(
            r["id"], {"id": r["id"], "label": _label(r["store"], r["name"]), "points": []}
        )
        s["points"].append({"t": r["t"], "price": r["price"]})

    # Preserve the caller's id order.
    return {"series": [by_id[i] for i in id_list if i in by_id]}
