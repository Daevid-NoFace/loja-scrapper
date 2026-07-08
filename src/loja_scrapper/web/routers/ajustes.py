"""Settings & maintenance: categories, daily-scrape schedule, DB upkeep, export."""

from __future__ import annotations

import csv
import io
import os
import plistlib
import sqlite3
import subprocess
import tempfile
from collections.abc import Iterator

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse

from loja_scrapper import DB_PATH
from loja_scrapper import config as cfg

from .. import scheduler
from ..deps import PLIST_PATH, VALID_STORES, get_db
from ..queries import execute
from ..scrape_ctl import scrape_pid
from ..schemas import CategoriesUpdate, PurgeRequest, ScheduleUpdate

router = APIRouter(prefix="/api", tags=["ajustes"])


# ---- config ------------------------------------------------------------------


@router.get("/config")
def get_config() -> dict:
    config = cfg.load()
    available = config.get("available_categories", {})
    disabled = config.get("disabled_categories", {})
    return {
        "stores": list(VALID_STORES),
        "categories": {
            store: {
                "available": available.get(store, []),
                "disabled": disabled.get(store, []),
            }
            for store in VALID_STORES
        },
        "schedule": config.get("schedule", {"hour": 4, "minute": 30}),
    }


@router.put("/config/categories")
def put_categories(body: CategoriesUpdate) -> dict:
    if body.store not in VALID_STORES:
        raise HTTPException(422, f"Loja desconhecida: {body.store}")
    config = cfg.load()
    config.setdefault("disabled_categories", {})[body.store] = body.disabled
    cfg.save(config)
    return {"ok": True}


@router.put("/config/schedule")
def put_schedule(body: ScheduleUpdate) -> dict:
    config = cfg.load()
    config["schedule"] = {"hour": body.hour, "minute": body.minute}
    cfg.save(config)

    if os.environ.get("LOJA_SCHEDULER") == "1":
        # No launchd in a container — APScheduler owns the nightly trigger instead.
        scheduler.reschedule(body.hour, body.minute)
        return {"ok": True, "applied": f"{body.hour:02d}:{body.minute:02d}"}

    if not PLIST_PATH.exists():
        raise HTTPException(500, f"Plist não encontrado: {PLIST_PATH}")
    try:
        with open(PLIST_PATH, "rb") as f:
            plist = plistlib.load(f)
        plist["StartCalendarInterval"] = {"Hour": body.hour, "Minute": body.minute}
        # Atomic write so a mid-write crash never corrupts the plist.
        fd, tmp = tempfile.mkstemp(dir=str(PLIST_PATH.parent), suffix=".plist")
        with os.fdopen(fd, "wb") as f:
            plistlib.dump(plist, f)
        os.replace(tmp, PLIST_PATH)
        subprocess.run(["launchctl", "unload", str(PLIST_PATH)], check=False)
        subprocess.run(["launchctl", "load", str(PLIST_PATH)], check=True)
    except (OSError, subprocess.CalledProcessError) as e:
        raise HTTPException(500, f"Erro ao atualizar launchd: {e}") from e
    return {"ok": True, "applied": f"{body.hour:02d}:{body.minute:02d}"}


# ---- maintenance -------------------------------------------------------------


@router.post("/maintenance/clear-history")
def clear_history(conn: sqlite3.Connection = Depends(get_db)) -> dict:
    cur = conn.execute("DELETE FROM scrape_runs WHERE status IN ('error', 'aborted')")
    conn.commit()
    return {"deleted": cur.rowcount}


@router.post("/maintenance/purge-inactive")
def purge_inactive(body: PurgeRequest, conn: sqlite3.Connection = Depends(get_db)) -> dict:
    if scrape_pid() is not None:
        raise HTTPException(409, "Não é possível purgar durante uma colheita")
    old = conn.execute(
        "SELECT id FROM products WHERE active=0 AND last_seen < datetime('now', ?)",
        (f"-{body.days} days",),
    ).fetchall()
    ids = [(r["id"],) for r in old]
    conn.executemany("DELETE FROM price_history WHERE product_id=?", ids)
    conn.executemany("DELETE FROM products WHERE id=?", ids)
    conn.commit()
    return {"removed": len(ids)}


@router.post("/maintenance/vacuum")
def vacuum() -> dict:
    if scrape_pid() is not None:
        raise HTTPException(409, "Não é possível compactar durante uma colheita")
    conn = sqlite3.connect(DB_PATH, check_same_thread=False)
    try:
        conn.execute("VACUUM")
    finally:
        conn.close()
    return {"ok": True}


# ---- export ------------------------------------------------------------------


@router.get("/export/products.csv")
def export_csv() -> StreamingResponse:
    def stream() -> Iterator[str]:
        conn = sqlite3.connect(DB_PATH, check_same_thread=False)
        conn.row_factory = sqlite3.Row
        buf = io.StringIO()
        writer = csv.writer(buf)
        try:
            cur = conn.execute("SELECT * FROM products WHERE active=1")
            writer.writerow([d[0] for d in cur.description])
            yield buf.getvalue()
            buf.seek(0)
            buf.truncate(0)
            for row in cur:
                writer.writerow(list(row))
                yield buf.getvalue()
                buf.seek(0)
                buf.truncate(0)
        finally:
            conn.close()

    return StreamingResponse(
        stream(),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=produtos.csv"},
    )
