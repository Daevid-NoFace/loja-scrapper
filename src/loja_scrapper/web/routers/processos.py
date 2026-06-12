"""Scrape control + live status (SSE)."""

from __future__ import annotations

import asyncio
import json
import sqlite3

from fastapi import APIRouter, Depends, HTTPException
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import StreamingResponse

from ..deps import VALID_STORES, clean_stores, get_db
from ..queries import rows
from ..scrape_ctl import launch_scrape, scrape_pid, stop_scrape, tail_log
from ..schemas import StartScrape

router = APIRouter(prefix="/api/scrape", tags=["processos"])

_RUNS_SQL = """SELECT store, started_at, finished_at, status, products_seen, detail
               FROM scrape_runs ORDER BY id DESC LIMIT ?"""


def _status() -> dict:
    pid = scrape_pid()
    return {"running": pid is not None, "pid": pid}


@router.get("/status")
def status() -> dict:
    return _status()


@router.get("/runs")
def runs(limit: int = 10, conn: sqlite3.Connection = Depends(get_db)) -> list[dict]:
    return rows(conn, _RUNS_SQL, (max(1, min(limit, 100)),))


@router.get("/log")
def log(lines: int = 25) -> dict:
    return {"text": tail_log(max(1, min(lines, 500)))}


@router.post("/start", status_code=202)
def start(body: StartScrape) -> dict:
    if scrape_pid() is not None:
        raise HTTPException(409, "Já existe uma colheita em execução")
    # Empty/unknown request ⇒ scrape all stores.
    stores = clean_stores(body.stores) or list(VALID_STORES)
    launch_scrape(stores)
    return _status()


@router.post("/stop")
def stop() -> dict:
    stop_scrape()
    return _status()


@router.get("/stream")
async def stream() -> StreamingResponse:
    """Server-Sent Events: one `tick` event with {status, runs, log}.

    Refreshes every 3s while a scrape runs, backs off to 15s when idle.
    """

    async def gen():
        from loja_scrapper import DB_PATH
        from loja_scrapper.db import connect

        def snapshot() -> dict:
            conn = connect(DB_PATH)
            try:
                return {
                    "status": _status(),
                    "runs": rows(conn, _RUNS_SQL, (10,)),
                    "log": tail_log(25),
                }
            finally:
                conn.close()

        while True:
            data = await run_in_threadpool(snapshot)
            yield f"event: tick\ndata: {json.dumps(data)}\n\n"
            await asyncio.sleep(3 if data["status"]["running"] else 15)

    return StreamingResponse(
        gen(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )
