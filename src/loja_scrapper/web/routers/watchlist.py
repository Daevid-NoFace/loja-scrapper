"""Price-watchlist CRUD. Evaluation/notification happens post-scrape (run_scrape)."""

from __future__ import annotations

import sqlite3

from fastapi import APIRouter, Depends, HTTPException

from loja_scrapper import watchlist

from ..deps import get_db
from ..schemas import WatchCreate, WatchToggle

router = APIRouter(prefix="/api/watches", tags=["watchlist"])


@router.get("")
def list_watches(conn: sqlite3.Connection = Depends(get_db)) -> list[dict]:
    """Each watch with its current cheapest matching product + trigger state."""
    return watchlist.current_status(conn)


@router.post("")
def create(body: WatchCreate, conn: sqlite3.Connection = Depends(get_db)) -> dict:
    return watchlist.add_watch(
        conn,
        body.query,
        target_price=body.target_price,
        target_unit_price=body.target_unit_price,
        stores=body.stores or None,
    )


@router.put("/{watch_id}")
def toggle(
    watch_id: int, body: WatchToggle, conn: sqlite3.Connection = Depends(get_db)
) -> dict:
    if not watchlist.set_active(conn, watch_id, body.active):
        raise HTTPException(404, "Vigia não encontrada")
    return {"ok": True}


@router.delete("/{watch_id}")
def remove(watch_id: int, conn: sqlite3.Connection = Depends(get_db)) -> dict:
    if not watchlist.delete_watch(conn, watch_id):
        raise HTTPException(404, "Vigia não encontrada")
    return {"ok": True}
