"""FastAPI web app — replaces the legacy Streamlit dashboard.

Dev:   uv run uvicorn loja_scrapper.web.app:app --reload --port 8000
Prod:  uv run python -m loja_scrapper.web   (serves API + built SPA on :8501)
"""
