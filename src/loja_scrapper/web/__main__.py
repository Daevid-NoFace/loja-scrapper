"""Production entrypoint: serve API + built SPA on :8501 (matches launchd)."""

from __future__ import annotations

import uvicorn

if __name__ == "__main__":
    uvicorn.run(
        "loja_scrapper.web.app:app",
        host="127.0.0.1",
        port=8501,
        log_level="info",
    )
