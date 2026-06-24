"""DB read/write helpers — ported from dashboard.py, returning plain dicts.

FTS safety is preserved verbatim from the Streamlit app: free text only ever
reaches the query through ``fts_query`` (which tokenises and quotes), and the
store filter is built from ``?`` placeholders — never value interpolation.
"""

from __future__ import annotations

import sqlite3

from loja_scrapper.db import fts_query

# Columns returned for every product row across catalogo / comparador / historico.
_COLS = (
    "p.id, p.store, p.name, p.brand, p.price, p.promo_price, p.list_price, "
    "p.unit_price, p.unit, p.quantity, p.category, p.url, p.image_url"
)
_COLS_PLAIN = _COLS.replace("p.", "")


def rows(conn: sqlite3.Connection, sql: str, params: tuple = ()) -> list[dict]:
    return [dict(r) for r in conn.execute(sql, params).fetchall()]


def execute(conn: sqlite3.Connection, sql: str, params: tuple = ()) -> None:
    conn.execute(sql, params)
    conn.commit()


def search_products(
    conn: sqlite3.Connection,
    query: str,
    stores: list[str],
    only_promos: bool,
    limit: int = 100,
) -> list[dict]:
    """Full-text search over active products (accent-insensitive via FTS5)."""
    sql = f"""
        SELECT {_COLS}
        FROM products_fts f JOIN products p ON p.id = f.rowid
        WHERE products_fts MATCH ? AND p.active = 1
    """
    params: list = [fts_query(query)]
    if stores:
        sql += f" AND p.store IN ({','.join('?' * len(stores))})"
        params += stores
    if only_promos:
        sql += " AND p.promo_price IS NOT NULL"
    sql += " ORDER BY rank LIMIT ?"
    params.append(limit)
    return rows(conn, sql, tuple(params))


def browse_products(
    conn: sqlite3.Connection,
    stores: list[str],
    only_promos: bool,
    limit: int = 200,
) -> list[dict]:
    """No-query browse: most recently seen active products."""
    sql = f"SELECT {_COLS_PLAIN} FROM products WHERE active=1"
    params: list = []
    if only_promos:
        sql += " AND promo_price IS NOT NULL"
    if stores:
        sql += f" AND store IN ({','.join('?' * len(stores))})"
        params += stores
    sql += " ORDER BY last_seen DESC LIMIT ?"
    params.append(limit)
    return rows(conn, sql, tuple(params))


def per_store_stats(conn: sqlite3.Connection) -> list[dict]:
    return rows(
        conn,
        """SELECT store,
                  COUNT(*) AS produtos,
                  SUM(promo_price IS NOT NULL) AS em_promo,
                  MAX(last_seen) AS atualizado
           FROM products WHERE active=1 GROUP BY store""",
    )
