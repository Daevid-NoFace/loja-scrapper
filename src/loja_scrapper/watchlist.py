"""Price watchlist: saved searches that alert on a target price or an all-time low.

A watch is a query/concept ("azeite gallo 1L") with optional targets (absolute €
and/or €-per-unit). After each nightly scrape, ``evaluate_and_record`` finds the
best matching product per watch, decides whether a trigger fired, and — using a
per-watch signature so an unchanged deal isn't re-announced every night — returns
only the *new* alerts for the caller to notify on.

Matching reuses ``catalog.search_products`` (the same FTS path as everything else),
so store filters are whitelisted and free text is tokenised safely.
"""

from __future__ import annotations

import sqlite3
from typing import Any

from . import catalog
from .db import now_iso
from .scrapers import SCRAPERS

_COLS = (
    "id, query, target_price, target_unit_price, stores, active, "
    "created_at, last_triggered_at, last_triggered_detail"
)


def _clean_stores(stores: list[str] | None) -> str | None:
    if not stores:
        return None
    cleaned = [s for s in stores if s in SCRAPERS]
    return ",".join(cleaned) or None


def list_watches(conn: sqlite3.Connection, active_only: bool = False) -> list[dict]:
    sql = f"SELECT {_COLS} FROM watches"
    if active_only:
        sql += " WHERE active = 1"
    sql += " ORDER BY id DESC"
    return [dict(r) for r in conn.execute(sql).fetchall()]


def add_watch(
    conn: sqlite3.Connection,
    query: str,
    target_price: float | None = None,
    target_unit_price: float | None = None,
    stores: list[str] | None = None,
) -> dict:
    cur = conn.execute(
        """INSERT INTO watches (query, target_price, target_unit_price, stores, created_at)
           VALUES (?, ?, ?, ?, ?)""",
        (query.strip(), target_price, target_unit_price, _clean_stores(stores), now_iso()),
    )
    conn.commit()
    row = conn.execute(
        f"SELECT {_COLS} FROM watches WHERE id = ?", (cur.lastrowid,)
    ).fetchone()
    return dict(row)


def delete_watch(conn: sqlite3.Connection, watch_id: int) -> bool:
    cur = conn.execute("DELETE FROM watches WHERE id = ?", (watch_id,))
    conn.commit()
    return cur.rowcount > 0


def set_active(conn: sqlite3.Connection, watch_id: int, active: bool) -> bool:
    cur = conn.execute(
        "UPDATE watches SET active = ? WHERE id = ?", (1 if active else 0, watch_id)
    )
    conn.commit()
    return cur.rowcount > 0


# ---- evaluation --------------------------------------------------------------


def _effective_price(p: dict) -> float | None:
    """The price a shopper actually pays: promo if present, else list price."""
    return p["promo_price"] if p["promo_price"] is not None else p["price"]


def _matches(conn: sqlite3.Connection, w: dict) -> list[dict]:
    stores = w["stores"].split(",") if w["stores"] else None
    return catalog.search_products(conn, w["query"], stores=stores, limit=50)


def _is_all_time_low(conn: sqlite3.Connection, product_id: int, price: float | None) -> bool:
    """True if `price` matches the lowest effective price ever recorded for it.

    Requires at least two recorded prices — a product with a single record has no
    prior price to undercut, so it isn't a meaningful "all-time low". price_history
    appends only on change and includes the current price as its latest row, so
    equality with the minimum means "as cheap as it has ever been".
    """
    if price is None:
        return False
    rows = conn.execute(
        "SELECT price, promo_price FROM price_history WHERE product_id = ?", (product_id,)
    ).fetchall()
    lows = [
        min(v for v in (r["price"], r["promo_price"]) if v is not None)
        for r in rows
        if r["price"] is not None or r["promo_price"] is not None
    ]
    return len(lows) >= 2 and price <= min(lows)


def _trigger_reasons(conn: sqlite3.Connection, w: dict, p: dict) -> list[str]:
    reasons: list[str] = []
    price = _effective_price(p)
    if w["target_price"] is not None and price is not None and price <= w["target_price"]:
        reasons.append(f"{price:.2f}€ ≤ alvo {w['target_price']:.2f}€")
    if (
        w["target_unit_price"] is not None
        and p["unit_price"] is not None
        and p["unit_price"] <= w["target_unit_price"]
    ):
        reasons.append(f"{p['unit_price']:.2f} ≤ alvo {w['target_unit_price']:.2f}/un.")
    if _is_all_time_low(conn, p["id"], price):
        reasons.append("mínimo histórico")
    return reasons


def _best_hit(conn: sqlite3.Connection, w: dict) -> dict | None:
    """Cheapest matching product that satisfies any trigger, or None."""
    candidates: list[tuple[dict, list[str]]] = []
    for p in _matches(conn, w):
        reasons = _trigger_reasons(conn, w, p)
        if reasons:
            candidates.append((p, reasons))
    if not candidates:
        return None
    p, reasons = min(candidates, key=lambda c: _effective_price(c[0]) or float("inf"))
    return {
        "product": p,
        "reasons": reasons,
        "signature": f"{p['id']}:{_effective_price(p)}",
    }


def evaluate_and_record(conn: sqlite3.Connection) -> list[dict]:
    """Find new price hits across all active watches; persist dedup state.

    Returns one entry per watch that *newly* triggered (signature changed since
    last time), so the caller notifies once per real change, not every night.
    """
    alerts: list[dict] = []
    for w in list_watches(conn, active_only=True):
        hit = _best_hit(conn, w)
        if hit:
            if hit["signature"] != w["last_triggered_detail"]:
                alerts.append({"watch_id": w["id"], "query": w["query"], **hit})
                conn.execute(
                    "UPDATE watches SET last_triggered_at = ?, last_triggered_detail = ? WHERE id = ?",
                    (now_iso(), hit["signature"], w["id"]),
                )
        elif w["last_triggered_detail"] is not None:
            # Deal gone — reset so it can alert again when it returns.
            conn.execute(
                "UPDATE watches SET last_triggered_detail = NULL WHERE id = ?", (w["id"],)
            )
    conn.commit()
    return alerts


def current_status(conn: sqlite3.Connection) -> list[dict]:
    """Watches plus their current best matching product (for the dashboard)."""
    out: list[dict] = []
    for w in list_watches(conn):
        matches = _matches(conn, w) if w["active"] else []
        best: dict[str, Any] | None = (
            min(matches, key=lambda p: _effective_price(p) or float("inf"))
            if matches
            else None
        )
        reasons = _trigger_reasons(conn, w, best) if best else []
        out.append({**w, "best": best, "triggered": bool(reasons), "reasons": reasons})
    return out
