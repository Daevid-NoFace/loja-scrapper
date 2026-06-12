"""Shared paths and request-scoped dependencies for the web API."""

from __future__ import annotations

import sqlite3
from collections.abc import Iterator
from pathlib import Path

from loja_scrapper import DB_PATH
from loja_scrapper.db import connect
from loja_scrapper.scrapers import SCRAPERS

PID_FILE = DB_PATH.parent / "scrape.pid"
SCRAPE_LOG = DB_PATH.parent / "scrape.log"
PLIST_PATH = Path.home() / "Library/LaunchAgents/com.david.loja-scrapper.plist"

#: The only store slugs the API will ever accept (continente, auchan, pingo-doce).
VALID_STORES: tuple[str, ...] = tuple(SCRAPERS)


def get_db() -> Iterator[sqlite3.Connection]:
    """Open a fresh connection per request and always close it."""
    conn = connect(DB_PATH)
    try:
        yield conn
    finally:
        conn.close()


def clean_stores(stores: list[str] | None) -> list[str]:
    """Whitelist incoming store slugs against SCRAPERS — drop anything unknown."""
    if not stores:
        return []
    return [s for s in stores if s in VALID_STORES]
