# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

MCP server + scrapers for the supermarket catalogs that serve Vila Nova de
Famalicão, Portugal. Scrapers write to a local SQLite DB; everything else (the
MCP server, the FastAPI API, the React dashboard) only reads it, so queries are
instant and decoupled from scraping. Product data and most user-facing strings
are in **Portuguese** — search "azeite", not "aceite"/"olive oil".

Phase-1 stores (live): Continente, Auchan, Pingo Doce — all on Salesforce
Commerce Cloud. Mercadona has **no online store in Portugal** (flyers only); do
not attempt a web scraper for it.

## Commands

Python (managed with `uv`):

```bash
uv sync                                                    # install deps
uv run python -m loja_scrapper.run_scrape                  # full scrape, all stores (~10-20 min/store at 1 req/s)
uv run python -m loja_scrapper.run_scrape --stores continente --max-products 50   # quick test scrape
uv run python -m loja_scrapper.mcp_server                  # MCP server (stdio)
uv run python -m loja_scrapper.web                         # production: API + built SPA on :8501
uv run uvicorn loja_scrapper.web.app:app --reload --port 8000   # dev API with hot reload
```

Docker (production — replaces the old macOS launchd deployment):

```bash
docker compose up -d --build   # build + run: API + built SPA on :8501, data/ bind-mounted
docker compose logs -f         # tail app logs
docker compose down            # stop
```

Frontend (`frontend/`, npm):

```bash
cd frontend && npm install
npm run build      # emits bundle into ../src/loja_scrapper/web/static/ (required before `web` serves the SPA)
npm run dev        # Vite on :5173, proxies /api -> :8000
npm run typecheck  # tsc --noEmit
```

There is no test suite and no Python linter configured. `--max-products` is the
fast feedback loop for scraper changes.

## Architecture

### Data flow

`scrapers/ → db.py (SQLite) → {mcp_server.py, web/}`. The DB at `data/loja.db`
(override with env `LOJA_DB`, read once in `__init__.py` as `DB_PATH`) is the
single source of truth and the only thing shared between the writer (scraper) and
the readers. No matching/joining happens server-side: readers return candidates
with a normalized `unit_price` (€/kg, €/L) and the consumer (Claude, or the
Comparador page) compares.

### Scrapers (`src/loja_scrapper/scrapers/`)

All three stores run SFCC, so they share `base.py` (`SFCCScraper`, ABC). Each
subclass supplies site coordinates (`site_id`, `base_url`), a category list
(explicit `category_cgids` **or** SEO `category_slugs` resolved to cgids at
runtime), and a `parse_tiles()` HTML-fragment parser. The base class owns
pagination of the `Search-UpdateGrid` controller, rate limiting (1 req/s,
exponential backoff, browser User-Agent), and category termination (stop on an
empty page or 2 consecutive pages yielding no new product IDs — tile counts are
unreliable). Register new scrapers in `scrapers/__init__.py::SCRAPERS`; that dict
is the authoritative store list everywhere downstream.

### Persistence (`db.py`)

- `upsert_product` appends to `price_history` **only when `price` or
  `promo_price` changed** — history is a change log, not a daily snapshot.
- `deactivate_missing` marks products absent from a run as `active=0` (delisted,
  never deleted). `run_scrape.py` only delists when the run saw
  ≥ `MIN_PRODUCTS_FOR_DELIST` (500) products, so a broken mid-run scrape doesn't
  mass-delist a live catalog. `--max-products` runs never delist.
- FTS5 virtual table `products_fts` with `remove_diacritics 2`, kept in sync by
  triggers. Free text must always go through `fts_query()` (tokenizes + quotes +
  prefix `*`) — never interpolate user text into a MATCH.
- `connect()` uses `check_same_thread=False` (FastAPI runs sync deps across a
  threadpool); safe because no connection is shared between concurrent requests.

### MCP server (`mcp_server.py`)

FastMCP, stdio transport. Tools: `search_products`, `get_product`,
`price_history`, `get_promotions`, `db_stats`. Holds one long-lived read
connection (`get_conn`). Register in Claude Code with `claude mcp add` (see
README). Tool docstrings instruct Claude to translate queries to Portuguese and
compare across stores via `unit_price`.

### Web layer (`src/loja_scrapper/web/`)

Single FastAPI app (`app.py`) serving JSON under `/api/*` **and** the built SPA
as a catch-all — order matters: API routers are registered before the
`/{full_path}` SPA fallback. One process in production (`web/__main__.py`,
:8501); in dev, two processes (uvicorn :8000 + Vite :5173 proxy).

- Routers (`web/routers/`) mirror the dashboard pages: `core` (stores/stats),
  `processos` (scrape control + SSE live status), `catalogo` (FTS search),
  `comparador`, `historico`, `ajustes` (config + maintenance + CSV export).
- `web/queries.py` holds DB read helpers (ported from the old Streamlit app),
  preserving the same FTS/placeholder safety. `web/deps.py` provides per-request
  connections (`get_db`) and `clean_stores()` — **all** incoming store slugs are
  whitelisted against `SCRAPERS` before use.
- `web/scrape_ctl.py` launches `run_scrape` as a detached subprocess
  (`shell=False`, fixed argv, store list already whitelisted), tracks it via a
  PID file, and tails `data/scrape.log`. The SSE `/api/scrape/stream` endpoint
  polls a fresh connection in a threadpool (3s while running, 15s idle).
- `ajustes` is the only router that touches the system: when `LOJA_SCHEDULER=1`
  (Docker — no launchd inside a container) it reschedules an in-process
  APScheduler job (`web/scheduler.py`) instead; on bare macOS it rewrites the
  launchd plist (`StartCalendarInterval`) atomically and reloads it via
  `launchctl`.
- Request bodies are Pydantic (`schemas.py`); **responses are plain dicts/lists**.
  Note the naming seam: DB/query helpers return Portuguese keys (`produtos`,
  `em_promo`, `atualizado`) while cross-cutting response keys are camelCase
  (`perStore`, `dbSizeMB`) — the React types in `frontend/src/types.ts` match
  whatever the endpoint actually returns, so check the router, not the DB column.

### Frontend (`frontend/`)

React 18 + TS + Vite, **Tailwind v4** (CSS-first `@theme`, no JS config).
React Router pages under `src/pages/` (one per dashboard tab), data fetching via
TanStack Query (`api/hooks.ts`), tables via TanStack Table, charts via Recharts,
live scrape status via SSE (`api/useEventSource.ts`). `api/client.ts` calls
same-origin `/api` (prod) or the Vite proxy (dev).

**Design system is enforced** — read `.interface-design/system.md` before
touching UI. Key rules: receipt-paper aesthetic (warm neutrals, no
teal/indigo, no drop shadows — depth is surface-color shifts + soft borders);
colors only from tokens in `src/styles/tokens.css` (no raw hex in components);
store color always via `lib/stores.ts::storeColor()`; every price/number uses
`font-mono` (tabular figures); reuse the signature components (`Etiqueta`,
`.store-spine`, `MetricTag`, `Panel`/`Button`/`Input` in `components/ui.tsx`).

## Deployment (Docker)

`docker compose up -d` builds `Dockerfile` (multi-stage: Vite build for the
SPA → `uv`-managed Python 3.12 runtime) and serves :8501, with `data/`
bind-mounted so `loja.db`, logs, and `config.json` survive rebuilds.
`LOJA_SCHEDULER=1` (baked into the image) makes `web/scheduler.py`
(APScheduler) own the nightly-scrape trigger in place of launchd, which
doesn't exist inside a container. `PYTHON_KEYRING_BACKEND` in
`docker-compose.yml` swaps the Assistente API-key store from macOS Keychain
(unavailable on Linux) to a plaintext file under the mounted `data/keyring/` —
fine for a local, single-user deployment, but note it's unencrypted-on-disk
unlike the native Keychain path.

Managed by Docker Desktop like any other container — start/stop/logs from
either the GUI or `docker compose`.

### Legacy: macOS launchd

This repo used to run as two launchd agents (`launchd/*.plist`,
`com.david.loja-dashboard` + `com.david.loja-scrapper`) directly on the host.
That path still works — `ajustes.py`'s schedule endpoint falls back to
rewriting the launchd plist whenever `LOJA_SCHEDULER` is unset — but the live
plists were removed from `~/Library/LaunchAgents/` when this repo switched to
Docker; `launchd/` is kept only as reference/template.

## Legacy

`legacy/dashboard.py` is the retired Streamlit dashboard, kept only as reference
during the SPA migration (and behind the `legacy` optional-deps group). The
FastAPI + React app fully replaced it — do not add features there.
