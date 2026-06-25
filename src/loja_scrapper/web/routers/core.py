"""Cross-cutting reads: store list and global stats."""

from __future__ import annotations

import sqlite3

from fastapi import APIRouter, Depends

from loja_scrapper import DB_PATH, health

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


@router.get("/health")
def health_check(conn: sqlite3.Connection = Depends(get_db)) -> dict:
    rows = health.store_health(conn)
    return {"stores": rows, "anyIssues": any(r["status"] != "ok" for r in rows)}
