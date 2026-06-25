"""Canonical read helpers over the catalog DB.

Single source of truth for the catalog "tools" exposed to language models —
imported by both the MCP server (``mcp_server.py``) and the in-app assistant.
Every function takes an open ``sqlite3.Connection`` as its first argument so the
caller owns connection lifetime: the MCP server passes one long-lived read
connection, the web layer passes a per-request connection.

This is the rich, model-facing product shape (includes ``promo_text`` and
``last_seen`` for freshness). The web dashboard keeps its own leaner shape in
``web/queries.py`` because the React types depend on those exact response keys.

FTS safety: free text only ever reaches a query through ``fts_query`` (tokenises
and quotes); store filters are built from ``?`` placeholders, never interpolated.
"""

from __future__ import annotations

import sqlite3
from typing import Any

from .db import fts_query

# Rich, model-facing column set (note: promo_text + last_seen, for freshness).
PRODUCT_COLS = (
    "p.id, p.store, p.name, p.brand, p.category, p.price, p.list_price, "
    "p.promo_price, p.promo_text, p.unit_price, p.unit, p.quantity, p.url, "
    "p.image_url, p.last_seen"
)


def _rows_to_dicts(rows: list[sqlite3.Row]) -> list[dict[str, Any]]:
    return [dict(r) for r in rows]


def search_products(
    conn: sqlite3.Connection,
    query: str,
    stores: list[str] | None = None,
    only_promos: bool = False,
    limit: int = 20,
) -> list[dict]:
    """Full-text search over active products (accent-insensitive via FTS5)."""
    sql = f"""
        SELECT {PRODUCT_COLS}
        FROM products_fts f JOIN products p ON p.id = f.rowid
        WHERE products_fts MATCH ? AND p.active = 1
    """
    params: list[Any] = [fts_query(query)]
    if stores:
        sql += f" AND p.store IN ({','.join('?' * len(stores))})"
        params += stores
    if only_promos:
        sql += " AND p.promo_price IS NOT NULL"
    sql += " ORDER BY rank LIMIT ?"
    params.append(max(1, min(limit, 100)))
    return _rows_to_dicts(conn.execute(sql, params).fetchall())


def get_product(conn: sqlite3.Connection, product_id: int) -> dict | None:
    """Fetch one product by its internal id (from search results)."""
    row = conn.execute(
        f"SELECT {PRODUCT_COLS}, p.ean, p.first_seen, p.active "
        "FROM products p WHERE p.id = ?",
        (product_id,),
    ).fetchone()
    return dict(row) if row else None


def price_history(
    conn: sqlite3.Connection, product_id: int, days: int = 90
) -> dict | None:
    """Price change history for a product (one entry per price change)."""
    prod = conn.execute(
        "SELECT id, store, name, brand, quantity FROM products WHERE id = ?",
        (product_id,),
    ).fetchone()
    if not prod:
        return None
    rows = conn.execute(
        """SELECT recorded_at, price, promo_price FROM price_history
           WHERE product_id = ? AND recorded_at >= datetime('now', ?)
           ORDER BY recorded_at""",
        (product_id, f"-{int(days)} days"),
    ).fetchall()
    return {**dict(prod), "history": _rows_to_dicts(rows)}


def get_promotions(
    conn: sqlite3.Connection,
    stores: list[str] | None = None,
    category_contains: str | None = None,
    limit: int = 50,
) -> list[dict]:
    """Current promotions, ordered by biggest discount percentage."""
    sql = f"""
        SELECT {PRODUCT_COLS},
               ROUND(100.0 * (p.list_price - p.promo_price) / p.list_price, 1)
                   AS discount_pct
        FROM products p
        WHERE p.active = 1 AND p.promo_price IS NOT NULL
              AND p.list_price > p.promo_price
    """
    params: list[Any] = []
    if stores:
        sql += f" AND p.store IN ({','.join('?' * len(stores))})"
        params += stores
    if category_contains:
        sql += " AND p.category LIKE ?"
        params.append(f"%{category_contains}%")
    sql += " ORDER BY discount_pct DESC LIMIT ?"
    params.append(max(1, min(limit, 200)))
    return _rows_to_dicts(conn.execute(sql, params).fetchall())


def db_stats(conn: sqlite3.Connection) -> dict:
    """Data freshness: products per store, last scrape runs, promo counts."""
    stores = _rows_to_dicts(
        conn.execute(
            """SELECT store,
                      COUNT(*) AS active_products,
                      SUM(promo_price IS NOT NULL) AS on_promo,
                      MAX(last_seen) AS last_updated
               FROM products WHERE active = 1 GROUP BY store"""
        ).fetchall()
    )
    runs = _rows_to_dicts(
        conn.execute(
            """SELECT store, started_at, finished_at, status, products_seen
               FROM scrape_runs ORDER BY id DESC LIMIT 10"""
        ).fetchall()
    )
    return {"stores": stores, "recent_runs": runs}
