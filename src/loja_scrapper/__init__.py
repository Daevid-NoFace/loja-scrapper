"""Scrapers + MCP server for supermarket catalogs (Vila Nova de Famalicão)."""

import os
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parents[2]
DB_PATH = Path(os.environ.get("LOJA_DB", PROJECT_ROOT / "data" / "loja.db"))
