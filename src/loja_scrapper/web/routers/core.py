"""Cross-cutting reads: store list and global stats."""

from __future__ import annotations

import sqlite3

from fastapi import APIRouter, Depends

from loja_scrapper import DB_PATH

from ..deps import VALID_STORES, get_db
from ..queries import per_store_stats

router = APIRouter(prefix="/api", tags=["core"])


@router.get("/stores")
def stores() -> list[str]:
    return list(VALID_STORES)


@router.get("/stats")
def stats(conn: sqlite3.Connection = Depends(get_db)) -> dict:
    size_mb = round(DB_PATH.stat().st_size / 1e6, 1) if DB_PATH.exists() else 0.0
    return {
        "perStore": per_store_stats(conn),
        "dbPath": str(DB_PATH),
        "dbSizeMB": size_mb,
    }
