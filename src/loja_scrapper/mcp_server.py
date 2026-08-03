"""MCP server exposing the scraped catalog database to Claude.

Run:  uv run python -m loja_scrapper.mcp_server   (stdio transport)

The read logic lives in ``catalog.py`` (shared with the in-app assistant); the
tools here are thin wrappers that supply the long-lived connection and keep the
Claude-facing signatures stable (single ``store`` filter, ``db_path`` in stats).
"""

from __future__ import annotations

import sqlite3

from fastmcp import FastMCP

from . import DB_PATH, catalog
from .db import connect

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
    return catalog.search_products(
        get_conn(),
        query,
        stores=[store] if store else None,
        only_promos=only_promos,
        limit=limit,
    )


@mcp.tool
def get_product(product_id: int) -> dict | None:
    """Fetch one product by its internal id (from search results)."""
    return catalog.get_product(get_conn(), product_id)


@mcp.tool
def price_history(product_id: int, days: int = 90) -> dict | None:
    """Price change history for a product (one entry per price change).

    Args:
        product_id: Internal product id (from search results).
        days: How far back to look (default 90).
    """
    return catalog.price_history(get_conn(), product_id, days)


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
    return catalog.get_promotions(
        get_conn(),
        stores=[store] if store else None,
        category_contains=category_contains,
        limit=limit,
    )


@mcp.tool
def db_stats() -> dict:
    """Data freshness: products per store, last scrape runs, promo counts."""
    return {**catalog.db_stats(get_conn()), "db_path": str(DB_PATH)}


if __name__ == "__main__":
    import os

    # stdio by default (Claude Desktop / local); set MCP_TRANSPORT=http to
    # expose over the network for remote clients (n8n, other machines on LAN).
    if os.environ.get("MCP_TRANSPORT") == "http":
        mcp.run(
            transport="http",
            host=os.environ.get("MCP_HOST", "0.0.0.0"),
            port=int(os.environ.get("MCP_PORT", "8502")),
            path="/mcp",
        )
    else:
        mcp.run()
