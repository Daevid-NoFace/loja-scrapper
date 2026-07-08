"""FastAPI application: JSON API under /api + the built React SPA."""

from __future__ import annotations

import os
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from . import scheduler
from .routers import (
    ajustes,
    assistant,
    catalogo,
    comparador,
    core,
    historico,
    processos,
    watchlist,
)

STATIC_DIR = Path(__file__).parent / "static"

app = FastAPI(title="loja-scrapper", docs_url="/api/docs", openapi_url="/api/openapi.json")

# Dev only: the Vite dev server (5173) proxies /api, but allow direct CORS too.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_methods=["*"],
    allow_headers=["*"],
)

for module in (core, processos, catalogo, comparador, historico, ajustes, assistant, watchlist):
    app.include_router(module.router)


@app.on_event("startup")
def _start_scheduler() -> None:
    # Only needed where launchd isn't available (Docker); see scheduler.py.
    if os.environ.get("LOJA_SCHEDULER") == "1":
        scheduler.start()


# ---- SPA static serving ------------------------------------------------------
# Registered AFTER the API routers so /api/* never reaches the catch-all.

if (STATIC_DIR / "assets").is_dir():
    app.mount("/assets", StaticFiles(directory=STATIC_DIR / "assets"), name="assets")


@app.get("/{full_path:path}")
def spa(full_path: str):
    index = STATIC_DIR / "index.html"
    if not index.exists():
        return {
            "detail": "Frontend not built. Run `cd frontend && npm run build`, "
            "or use the Vite dev server for development."
        }
    candidate = STATIC_DIR / full_path
    if full_path and candidate.is_file():
        return FileResponse(candidate)
    return FileResponse(index)  # client-side routing fallback
