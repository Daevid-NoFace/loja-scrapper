"""Scrape process control — ported verbatim from dashboard.py.

The only user-controlled input is the store list, which callers MUST whitelist
via ``deps.clean_stores`` before calling ``launch_scrape``. The argv is fixed
and ``shell=False``, so no argument injection is possible.
"""

from __future__ import annotations

import os
import signal
import subprocess
import sys
from collections import deque

from loja_scrapper import DB_PATH, PROJECT_ROOT
from loja_scrapper.db import connect, now_iso

from .deps import PID_FILE, SCRAPE_LOG


def scrape_pid() -> int | None:
    """Return the PID of a live scrape, or None (clears stale PID files)."""
    if not PID_FILE.exists():
        return None
    try:
        pid = int(PID_FILE.read_text().strip())
        os.kill(pid, 0)
        return pid
    except (ValueError, ProcessLookupError, PermissionError):
        return None


def launch_scrape(stores: list[str]) -> None:
    log_handle = open(SCRAPE_LOG, "a")
    subprocess.Popen(
        [sys.executable, "-m", "loja_scrapper.run_scrape", "--stores", ",".join(stores)],
        cwd=PROJECT_ROOT,
        stdout=log_handle,
        stderr=subprocess.STDOUT,
        start_new_session=True,
    )


def stop_scrape() -> None:
    pid = scrape_pid()
    if pid:
        os.kill(pid, signal.SIGTERM)
    PID_FILE.unlink(missing_ok=True)
    conn = connect(DB_PATH)
    try:
        conn.execute(
            "UPDATE scrape_runs SET status='aborted', finished_at=? WHERE status='running'",
            (now_iso(),),
        )
        conn.commit()
    finally:
        conn.close()


def tail_log(n: int = 25) -> str:
    if not SCRAPE_LOG.exists():
        return "(sem registros ainda)"
    with open(SCRAPE_LOG, errors="replace") as f:
        lines = deque(f, maxlen=n)
    return "".join(lines) or "(log vazio)"
