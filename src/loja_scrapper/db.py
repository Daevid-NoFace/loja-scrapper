"""SQLite schema and persistence helpers."""

from __future__ import annotations

import re
import sqlite3
from datetime import datetime, timezone
from pathlib import Path

SCHEMA = """
CREATE TABLE IF NOT EXISTS products (
    id INTEGER PRIMARY KEY,
    store TEXT NOT NULL,
    store_product_id TEXT NOT NULL,
    name TEXT NOT NULL,
    brand TEXT,
    category TEXT,
    price REAL,
    list_price REAL,
    promo_price REAL,
    promo_text TEXT,
    unit_price REAL,
    unit TEXT,
    quantity TEXT,
    url TEXT,
    image_url TEXT,
    ean TEXT,
    first_seen TEXT NOT NULL,
    last_seen TEXT NOT NULL,
    active INTEGER NOT NULL DEFAULT 1,
    UNIQUE (store, store_product_id)
);

CREATE TABLE IF NOT EXISTS price_history (
    id INTEGER PRIMARY KEY,
    product_id INTEGER NOT NULL REFERENCES products (id),
    recorded_at TEXT NOT NULL,
    price REAL,
    promo_price REAL
);
CREATE INDEX IF NOT EXISTS idx_history_product ON price_history (product_id, recorded_at);

CREATE TABLE IF NOT EXISTS scrape_runs (
    id INTEGER PRIMARY KEY,
    store TEXT NOT NULL,
    started_at TEXT NOT NULL,
    finished_at TEXT,
    products_seen INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'running',
    detail TEXT
);

CREATE TABLE IF NOT EXISTS watches (
    id INTEGER PRIMARY KEY,
    query TEXT NOT NULL,
    target_price REAL,
    target_unit_price REAL,
    stores TEXT,
    active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,
    last_triggered_at TEXT,
    last_triggered_detail TEXT
);

CREATE VIRTUAL TABLE IF NOT EXISTS products_fts USING fts5(
    name, brand, category,
    content='products', content_rowid='id',
    tokenize='unicode61 remove_diacritics 2'
);

CREATE TRIGGER IF NOT EXISTS products_ai AFTER INSERT ON products BEGIN
    INSERT INTO products_fts (rowid, name, brand, category)
    VALUES (new.id, new.name, new.brand, new.category);
END;
CREATE TRIGGER IF NOT EXISTS products_ad AFTER DELETE ON products BEGIN
    INSERT INTO products_fts (products_fts, rowid, name, brand, category)
    VALUES ('delete', old.id, old.name, old.brand, old.category);
END;
CREATE TRIGGER IF NOT EXISTS products_au AFTER UPDATE OF name, brand, category ON products BEGIN
    INSERT INTO products_fts (products_fts, rowid, name, brand, category)
    VALUES ('delete', old.id, old.name, old.brand, old.category);
    INSERT INTO products_fts (rowid, name, brand, category)
    VALUES (new.id, new.name, new.brand, new.category);
END;
"""


def fts_query(query: str) -> str:
    """Turn free text into an FTS5 prefix query: leite mimosa -> "leite"* "mimosa"*"""
    terms = re.findall(r"\w+", query, re.UNICODE)
    return " ".join(f'"{t}"*' for t in terms) or '""'


def now_iso() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def connect(path: Path) -> sqlite3.Connection:
    path.parent.mkdir(parents=True, exist_ok=True)
    # check_same_thread=False: FastAPI dispatches sync dependencies and endpoints
    # across threadpool threads, so one request's connection may be created and
    # used on different threads. Safe here — a connection is never shared between
    # concurrent requests (each gets its own via get_db / per-call connect).
    conn = sqlite3.connect(path, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL")
    conn.execute("PRAGMA foreign_keys=ON")
    conn.executescript(SCHEMA)
    _migrate(conn)
    return conn


def _migrate(conn: sqlite3.Connection) -> None:
    """Add columns introduced after a DB was first created (CREATE IF NOT EXISTS
    won't alter an existing table)."""
    cols = {r["name"] for r in conn.execute("PRAGMA table_info(products)")}
    if "image_url" not in cols:
        conn.execute("ALTER TABLE products ADD COLUMN image_url TEXT")


def start_run(conn: sqlite3.Connection, store: str) -> int:
    cur = conn.execute(
        "INSERT INTO scrape_runs (store, started_at) VALUES (?, ?)",
        (store, now_iso()),
    )
    conn.commit()
    return cur.lastrowid


def finish_run(
    conn: sqlite3.Connection, run_id: int, status: str, seen: int, detail: str = ""
) -> None:
    conn.execute(
        "UPDATE scrape_runs SET finished_at=?, status=?, products_seen=?, detail=? WHERE id=?",
        (now_iso(), status, seen, detail, run_id),
    )
    conn.commit()


def upsert_product(conn: sqlite3.Connection, store: str, p: dict) -> int:
    """Insert/update one product; append price_history only when price changed.

    `p` keys: store_product_id, name, brand, category, price, list_price,
    promo_price, promo_text, unit_price, unit, quantity, url, ean.
    Returns the product rowid.
    """
    ts = now_iso()
    row = conn.execute(
        "SELECT id, price, promo_price FROM products WHERE store=? AND store_product_id=?",
        (store, p["store_product_id"]),
    ).fetchone()

    if row is None:
        cur = conn.execute(
            """INSERT INTO products
               (store, store_product_id, name, brand, category, price, list_price,
                promo_price, promo_text, unit_price, unit, quantity, url, image_url,
                ean, first_seen, last_seen, active)
               VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,1)""",
            (
                store, p["store_product_id"], p["name"], p.get("brand"),
                p.get("category"), p.get("price"), p.get("list_price"),
                p.get("promo_price"), p.get("promo_text"), p.get("unit_price"),
                p.get("unit"), p.get("quantity"), p.get("url"), p.get("image_url"),
                p.get("ean"), ts, ts,
            ),
        )
        pid = cur.lastrowid
        conn.execute(
            "INSERT INTO price_history (product_id, recorded_at, price, promo_price) VALUES (?,?,?,?)",
            (pid, ts, p.get("price"), p.get("promo_price")),
        )
        return pid

    pid = row["id"]
    changed = (row["price"] != p.get("price")) or (row["promo_price"] != p.get("promo_price"))
    conn.execute(
        """UPDATE products SET name=?, brand=?, category=?, price=?, list_price=?,
           promo_price=?, promo_text=?, unit_price=?, unit=?, quantity=?, url=?,
           image_url=COALESCE(?, image_url), ean=COALESCE(?, ean),
           last_seen=?, active=1 WHERE id=?""",
        (
            p["name"], p.get("brand"), p.get("category"), p.get("price"),
            p.get("list_price"), p.get("promo_price"), p.get("promo_text"),
            p.get("unit_price"), p.get("unit"), p.get("quantity"), p.get("url"),
            p.get("image_url"), p.get("ean"), ts, pid,
        ),
    )
    if changed:
        conn.execute(
            "INSERT INTO price_history (product_id, recorded_at, price, promo_price) VALUES (?,?,?,?)",
            (pid, ts, p.get("price"), p.get("promo_price")),
        )
    return pid


def deactivate_missing(conn: sqlite3.Connection, store: str, seen_ids: set[str]) -> int:
    """Mark store products not seen in this run as inactive (delisted)."""
    rows = conn.execute(
        "SELECT id, store_product_id FROM products WHERE store=? AND active=1", (store,)
    ).fetchall()
    gone = [r["id"] for r in rows if r["store_product_id"] not in seen_ids]
    conn.executemany("UPDATE products SET active=0 WHERE id=?", [(i,) for i in gone])
    return len(gone)
