"""Data-freshness / scrape-health checks over the catalog DB.

The dashboard and the assistant both need to know whether a store's data is fresh
or silently stale (a scraper that broke leaves old rows behind, never an error).
This computes per-store freshness from ``products.last_seen`` (updated on every
scrape that still sees a product) and the latest ``scrape_runs`` row.

Age is computed in Python from the UTC ``...Z`` timestamps to avoid SQLite's
historically patchy parsing of the trailing ``Z``.
"""

from __future__ import annotations

import sqlite3
from datetime import datetime, timezone

from .scrapers import SCRAPERS

#: A store is "stale" if its newest product hasn't been refreshed in this long.
#: The scrape runs nightly, so >2 days means at least one run was missed/broken.
STALE_AFTER_DAYS = 2.0

# Display names (the slugs are the DB store keys).
STORE_LABELS = {
    "continente": "Continente",
    "auchan": "Auchan",
    "pingo-doce": "Pingo Doce",
    "lidl": "Lidl",
}


def _label(store: str) -> str:
    return STORE_LABELS.get(store, store)


def _age_days(ts: str | None) -> float | None:
    if not ts:
        return None
    try:
        dt = datetime.strptime(ts, "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=timezone.utc)
    except ValueError:
        return None
    return (datetime.now(timezone.utc) - dt).total_seconds() / 86400.0


def store_health(
    conn: sqlite3.Connection, stale_after_days: float = STALE_AFTER_DAYS
) -> list[dict]:
    """Per-store freshness. One row per known store, even if it has no data."""
    counts = {
        r["store"]: r
        for r in conn.execute(
            """SELECT store, COUNT(*) AS products, MAX(last_seen) AS last_seen
               FROM products WHERE active = 1 GROUP BY store"""
        ).fetchall()
    }
    last_runs = {
        r["store"]: r
        for r in conn.execute(
            """SELECT store, status, finished_at, products_seen
               FROM scrape_runs
               WHERE id IN (SELECT MAX(id) FROM scrape_runs GROUP BY store)"""
        ).fetchall()
    }

    out: list[dict] = []
    for store in SCRAPERS:
        c = counts.get(store)
        products = c["products"] if c else 0
        last_seen = c["last_seen"] if c else None
        age = _age_days(last_seen)
        run = last_runs.get(store)

        empty = products == 0
        stale = (not empty) and (age is None or age > stale_after_days)
        status = "empty" if empty else "stale" if stale else "ok"

        out.append(
            {
                "store": store,
                "label": _label(store),
                "products": products,
                "last_seen": last_seen,
                "age_days": round(age, 1) if age is not None else None,
                "stale": stale,
                "empty": empty,
                "status": status,
                "last_run_status": run["status"] if run else None,
            }
        )
    return out


def has_issues(conn: sqlite3.Connection) -> bool:
    return any(r["status"] != "ok" for r in store_health(conn))


def _age_human(age_days: float | None) -> str:
    if age_days is None:
        return "idade desconhecida"
    d = int(round(age_days))
    if d <= 0:
        return "atualizado hoje"
    return "há 1 dia" if d == 1 else f"há {d} dias"


def freshness_note(conn: sqlite3.Connection) -> str:
    """One-line PT freshness summary to ground the assistant's answers."""
    try:
        rows = store_health(conn)
    except Exception:  # noqa: BLE001 — never let this break a chat turn
        return ""
    parts = []
    for r in rows:
        if r["empty"]:
            parts.append(f"{r['label']}: sem dados")
        else:
            tag = " — DESATUALIZADO" if r["stale"] else ""
            parts.append(f"{r['label']}: {_age_human(r['age_days'])}{tag}")
    if not parts:
        return ""
    return "Frescura dos dados por loja: " + "; ".join(parts) + "."
