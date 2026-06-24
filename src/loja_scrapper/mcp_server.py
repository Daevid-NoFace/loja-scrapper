"""MCP server exposing the scraped catalog database to Claude.

Run:  uv run python -m loja_scrapper.mcp_server   (stdio transport)
"""

from __future__ import annotations

import sqlite3
from typing import Any

from fastmcp import FastMCP

from . import DB_PATH
from .db import connect, fts_query

mcp = FastMCP(
    "loja-scrapper",
    instructions=(
        "Product catalogs scraped from supermarkets serving Vila Nova de "
        "Famalicão (Portugal): Continente, Auchan and Pingo Doce. Product "
        "names are in Portuguese — translate query terms to Portuguese "
        "(e.g. 'aceite de oliva' -> 'azeite'). To compare prices across "
        "stores, search each store and compare candidates using unit_price "
        "(€/kg or €/L) for fairness. Check db_stats for data freshness."
    ),
)

_conn: sqlite3.Connection | None = None


def get_conn() -> sqlite3.Connection:
    global _conn
    if _conn is None:
        _conn = connect(DB_PATH)
    return _conn


def _rows_to_dicts(rows: list[sqlite3.Row]) -> list[dict[str, Any]]:
    return [dict(r) for r in rows]


PRODUCT_COLS = (
    "p.id, p.store, p.name, p.brand, p.category, p.price, p.list_price, "
    "p.promo_price, p.promo_text, p.unit_price, p.unit, p.quantity, p.url, "
    "p.image_url, p.last_seen"
)


@mcp.tool
def search_products(
    query: str,
    store: str | None = None,
    only_promos: bool = False,
    limit: int = 20,
) -> list[dict]:
    """Full-text search over the product catalog (accent-insensitive).

    Args:
        query: Search terms in Portuguese (e.g. "azeite virgem extra").
        store: Optional filter: "continente", "auchan" or "pingo-doce".
        only_promos: Only products currently on promotion.
        limit: Max results (default 20).

    Returns products with current price, promo price if discounted, and
    unit_price (€ per kg/L/unit) for fair cross-store comparison.
    """
    sql = f"""
        SELECT {PRODUCT_COLS}
        FROM products_fts f JOIN products p ON p.id = f.rowid
        WHERE products_fts MATCH ? AND p.active = 1
    """
    params: list[Any] = [fts_query(query)]
    if store:
        sql += " AND p.store = ?"
        params.append(store)
    if only_promos:
        sql += " AND p.promo_price IS NOT NULL"
    sql += " ORDER BY rank LIMIT ?"
    params.append(max(1, min(limit, 100)))
    return _rows_to_dicts(get_conn().execute(sql, params).fetchall())


@mcp.tool
def get_product(product_id: int) -> dict | None:
    """Fetch one product by its internal id (from search results)."""
    row = get_conn().execute(
        f"SELECT {PRODUCT_COLS}, p.ean, p.first_seen, p.active "
        "FROM products p WHERE p.id = ?",
        (product_id,),
    ).fetchone()
    return dict(row) if row else None


@mcp.tool
def price_history(product_id: int, days: int = 90) -> dict | None:
    """Price change history for a product (one entry per price change).

    Args:
        product_id: Internal product id (from search results).
        days: How far back to look (default 90).
    """
    conn = get_conn()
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


@mcp.tool
def get_promotions(
    store: str | None = None,
    category_contains: str | None = None,
    limit: int = 50,
) -> list[dict]:
    """Current promotions, ordered by biggest discount percentage.

    Args:
        store: Optional filter: "continente", "auchan" or "pingo-doce".
        category_contains: Substring filter on category (Portuguese, e.g. "vinho").
        limit: Max results (default 50).
    """
    sql = f"""
        SELECT {PRODUCT_COLS},
               ROUND(100.0 * (p.list_price - p.promo_price) / p.list_price, 1)
                   AS discount_pct
        FROM products p
        WHERE p.active = 1 AND p.promo_price IS NOT NULL
              AND p.list_price > p.promo_price
    """
    params: list[Any] = []
    if store:
        sql += " AND p.store = ?"
        params.append(store)
    if category_contains:
        sql += " AND p.category LIKE ?"
        params.append(f"%{category_contains}%")
    sql += " ORDER BY discount_pct DESC LIMIT ?"
    params.append(max(1, min(limit, 200)))
    return _rows_to_dicts(get_conn().execute(sql, params).fetchall())


@mcp.tool
def db_stats() -> dict:
    """Data freshness: products per store, last scrape runs, promo counts."""
    conn = get_conn()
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
    return {"stores": stores, "recent_runs": runs, "db_path": str(DB_PATH)}


if __name__ == "__main__":
    mcp.run()
