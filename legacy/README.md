# legacy/

Retired code, kept for reference.

- **`dashboard.py`** — the original Streamlit dashboard, replaced by the FastAPI +
  React SPA in `src/loja_scrapper/web/` + `frontend/`. To run it you need the legacy
  extras: `uv sync --extra legacy`, then `uv run streamlit run legacy/dashboard.py`.
