# loja-scrapper

Price tracker for the supermarkets that serve **Vila Nova de Famalicão, Portugal**.
Scrapers feed a local SQLite database; everything else only reads it — an **MCP
server** (for Claude and other MCP clients), a **FastAPI + React dashboard**, a
built-in **AI assistant** (use any model — cloud key or local), **price alerts**,
and **data-freshness checks**.

> Product data and the whole UI are in **Portuguese** — search `azeite`, not "olive oil".

**🌐 [English](#english) · [Español](#español)**

---

# English

## What it is

`scrapers → db.py (SQLite) → { mcp_server, web dashboard, assistant }`.

The DB at `data/loja.db` is the single source of truth and the only thing shared
between the writer (scraper) and the readers. No cross-store matching happens
server-side: readers return candidates with a normalized `unit_price` (€/kg, €/L)
and the consumer (you, Claude, or the assistant) compares.

## Stores

| Store | Status | Platform | Notes |
|---|---|---|---|
| Continente | ✅ live | SFCC (`Sites-continente-Site`) | €/kg from the site, promos |
| Auchan | ✅ live | SFCC (`Sites-AuchanPT-Site`) | €/unit from the site |
| Pingo Doce | ✅ live | SFCC (`Sites-pingo-doce-Site`) | mercadao.pt redirects here |
| Lidl | ⏳ backlog | own storefront (not SFCC) | online catalog exists; needs its own scraper |
| Mercadona | ❌ n/a | — | **no online store in Portugal**; flyers only |

The three live stores all run Salesforce Commerce Cloud, so they share one base
scraper ([`base.py`](src/loja_scrapper/scrapers/base.py)).

## Requirements

- **Python 3.11+** and [**uv**](https://docs.astral.sh/uv/) (package manager)
- **Node.js 18+** and npm (to build the dashboard frontend)
- **macOS** for the optional extras: nightly scrape (launchd), the assistant's
  Keychain key storage, and native price/anomaly notifications. The core (scrape,
  MCP, dashboard) runs anywhere.

## Quick start — clone to running dashboard

```bash
# 1. clone
git clone <repo-url> loja-scrapper && cd loja-scrapper

# 2. Python deps
uv sync

# 3. build the frontend (emits into src/loja_scrapper/web/static/)
cd frontend && npm install && npm run build && cd ..

# 4. get some data — quick test scrape (one store, 50 products)
uv run python -m loja_scrapper.run_scrape --stores continente --max-products 50

# 5. run the dashboard (API + built SPA)
uv run python -m loja_scrapper.web        # http://localhost:8501
```

Open **http://localhost:8501**. For a full catalog, run a complete scrape
(below) — the quick one is just to see the UI populated.

## Scraping

```bash
# full scrape, all stores (~10-20 min/store at 1 req/s)
uv run python -m loja_scrapper.run_scrape

# specific store(s)
uv run python -m loja_scrapper.run_scrape --stores continente,auchan

# quick test (never delists, never notifies)
uv run python -m loja_scrapper.run_scrape --stores continente --max-products 50
```

- History: a `price_history` row is written **only when a price changes**.
- A full run that sees ≥500 products marks absent products `active=0` (delisted,
  never deleted). Capped (`--max-products`) runs never delist.
- After a full run, anomalies (a failed store or a suspiciously low count) and
  any **price-alert hits** fire a native macOS notification.

### Nightly scrape (macOS launchd)

```bash
cp launchd/com.david.loja-scrapper.plist ~/Library/LaunchAgents/
launchctl load ~/Library/LaunchAgents/com.david.loja-scrapper.plist
```

Runs at 04:30 (editable live from the **Ajustes** page); if the Mac was asleep it
runs on wake. Logs in `data/scrape.log`. A second agent
(`com.david.loja-dashboard`, KeepAlive) keeps the dashboard on :8501 always.

## The dashboard

FastAPI (JSON API under `/api/*`) + React/TypeScript SPA (Vite, Tailwind v4),
one process in production serving both.

| Page | What it does |
|---|---|
| **Processos** | Live scrape via SSE; start/stop per store; real-time log; freshness bars |
| **Catálogo** | FTS search with store + promo filters |
| **Comparador** | One product across the 3 stores + the best €/kg-€/L (the *etiqueta*) |
| **Histórico** | Price-over-time charts per product (Recharts) |
| **Alertas** | Price watchlist — alerts on a target price or all-time low |
| **Assistente** | Natural-language Q&A over the catalog, using any AI model |
| **Ajustes** | Categories on/off per store, daily-scrape time, DB upkeep, CSV export, **AI provider config** |

### Dev mode (hot reload)

```bash
# two processes
uv run uvicorn loja_scrapper.web.app:app --reload --port 8000   # API
cd frontend && npm run dev                                      # Vite :5173 (proxies /api -> :8000)
```

`npm run typecheck` runs `tsc --noEmit`. There is no Python test suite.

## AI assistant — use any model (cloud or local)

The assistant talks to providers through the **OpenAI-compatible** interface, so
OpenAI, OpenRouter, **Ollama**, **LM Studio**, vLLM, etc. all work by swapping the
base URL. The function-calling loop runs server-side and streams the answer;
it queries the catalog via the same tools the MCP server exposes, and every answer
is grounded in current per-store data freshness.

Configure in **Ajustes → "Assistente IA"**:

| Provider | Base URL | Model | API key |
|---|---|---|---|
| **LM Studio** | `http://localhost:1234/v1` | the model id LM Studio shows (e.g. `google/gemma-3-4b`) | *(empty)* |
| **Ollama** | `http://localhost:11434/v1` | e.g. `qwen2.5`, `llama3.1` | *(empty)* |
| **OpenAI** | `https://api.openai.com/v1` | e.g. `gpt-4o-mini` | your key |
| **OpenRouter** | `https://openrouter.ai/api/v1` | e.g. `anthropic/claude-3.5-sonnet` | your key |

Then **Guardar → Testar ligação** (green = OK) and use the **Assistente** page.

- **Local models need no key** — leave the field empty.
- **Cloud keys are stored in the macOS Keychain** (service `loja-scrapper-assistant`),
  never in the repo or `config.json`. The API only ever returns a masked tail
  (`••••1234`); saving with an empty key field keeps the existing one.
- **Tool-calling caveat:** the assistant always offers tools so the model can fetch
  real prices. Small models (e.g. Gemma 3 4B) call tools unreliably and may answer
  without querying. For best results use a tool-calling-capable model
  (Qwen2.5-Instruct, Llama-3.1-Instruct, or any frontier cloud model).

> The MCP server (for Claude) and this in-app assistant are independent — you can
> use either or both.

## Price alerts (Alertas)

Save a product query (in Portuguese) with optional targets:

- **Target €** — alert when the cheapest match drops to/below this price.
- **Target €/unit** — same, on the normalized `unit_price`.
- **No target** — alert on a genuine **all-time low** (the product reaches its
  lowest recorded price, requiring a prior higher price).

Alerts are evaluated after each **full nightly scrape** and sent as macOS
notifications. A per-watch dedup ensures an unchanged deal isn't re-announced
every night; if the deal disappears and returns, it alerts again.

## Data freshness (data-trust)

A scraper that silently breaks leaves stale rows behind (never an error). So:

- `GET /api/health` reports each store's `ok` / `stale` / `empty` status.
- The sidebar shows a warning when any store is stale/empty; Processos shows a
  red badge on that store's freshness bar.
- The assistant injects current freshness into every answer, so it warns instead
  of confidently quoting stale prices.

## MCP server (Claude and other MCP clients)

```bash
# run standalone (stdio)
uv run python -m loja_scrapper.mcp_server

# register in Claude Code
claude mcp add --scope user loja-scrapper -- \
  ~/.local/bin/uv run --project ~/Documents/dev/loja-scrapper python -m loja_scrapper.mcp_server
```

Tools: `search_products`, `get_product`, `price_history`, `get_promotions`,
`db_stats`. (The read logic is shared with the in-app assistant via `catalog.py`.)

## Configuration & data

- **`data/loja.db`** — the database. Override location with env `LOJA_DB`.
- **`data/config.json`** — non-secret settings (categories on/off, daily-scrape
  time, AI provider base URL/model). Created on first use.
- **macOS Keychain** — the AI provider's API key only.
- **`data/scrape.log`**, **`data/scrape.pid`** — scrape runtime state.

## Architecture (one-liner per layer)

- **Scrapers** (`scrapers/`): SFCC base + one subclass per store; 1 req/s, backoff,
  browser UA. Register new stores in `scrapers/__init__.py::SCRAPERS` — everything
  downstream derives from that dict.
- **DB** (`db.py`): schema, upsert (history-on-change), FTS5 (`remove_diacritics 2`).
- **Catalog tools** (`catalog.py`): canonical reads shared by the MCP server and assistant.
- **Assistant** (`assistant/`): OpenAI-compat client, Keychain key, streaming tool loop.
- **Health / notify / watchlist** (`health.py`, `notify.py`, `watchlist.py`): data-trust + alerts.
- **Web** (`web/`): FastAPI routers under `/api/*` + the built SPA as a catch-all.

The retired Streamlit dashboard lives in [`legacy/`](legacy/) for reference only.

---

# Español

## Qué es

`scrapers → db.py (SQLite) → { mcp_server, dashboard web, asistente }`.

La base en `data/loja.db` es la única fuente de verdad y lo único que comparten el
escritor (scraper) y los lectores. No hay *matching* entre tiendas en el servidor:
los lectores devuelven candidatos con un `unit_price` normalizado (€/kg, €/L) y el
consumidor (tú, Claude o el asistente) compara.

## Tiendas

| Tienda | Estado | Plataforma | Notas |
|---|---|---|---|
| Continente | ✅ activa | SFCC (`Sites-continente-Site`) | €/kg del sitio, promos |
| Auchan | ✅ activa | SFCC (`Sites-AuchanPT-Site`) | €/unidad del sitio |
| Pingo Doce | ✅ activa | SFCC (`Sites-pingo-doce-Site`) | mercadao.pt redirige aquí |
| Lidl | ⏳ pendiente | tienda propia (no SFCC) | hay catálogo online; requiere su propio scraper |
| Mercadona | ❌ n/d | — | **sin tienda online en Portugal**; solo folletos |

Las tres tiendas activas corren Salesforce Commerce Cloud, así que comparten un
scraper base ([`base.py`](src/loja_scrapper/scrapers/base.py)).

## Requisitos

- **Python 3.11+** y [**uv**](https://docs.astral.sh/uv/) (gestor de paquetes)
- **Node.js 18+** y npm (para compilar el frontend del dashboard)
- **macOS** para los extras opcionales: scrape nocturno (launchd), guardado de la
  clave del asistente en el Llavero (Keychain) y notificaciones nativas. El núcleo
  (scrape, MCP, dashboard) funciona en cualquier sistema.

## Inicio rápido — del clon al dashboard funcionando

```bash
# 1. clonar
git clone <repo-url> loja-scrapper && cd loja-scrapper

# 2. dependencias de Python
uv sync

# 3. compilar el frontend (genera en src/loja_scrapper/web/static/)
cd frontend && npm install && npm run build && cd ..

# 4. obtener datos — scrape de prueba (una tienda, 50 productos)
uv run python -m loja_scrapper.run_scrape --stores continente --max-products 50

# 5. arrancar el dashboard (API + SPA compilada)
uv run python -m loja_scrapper.web        # http://localhost:8501
```

Abre **http://localhost:8501**. Para el catálogo completo, lanza un scrape completo
(abajo) — el de prueba solo sirve para ver la interfaz con datos.

## Scraping

```bash
# scrape completo, todas las tiendas (~10-20 min/tienda a 1 req/s)
uv run python -m loja_scrapper.run_scrape

# tienda(s) concreta(s)
uv run python -m loja_scrapper.run_scrape --stores continente,auchan

# prueba rápida (nunca deslista, nunca notifica)
uv run python -m loja_scrapper.run_scrape --stores continente --max-products 50
```

- Histórico: se escribe una fila en `price_history` **solo cuando cambia el precio**.
- Un scrape completo que ve ≥500 productos marca los ausentes como `active=0`
  (deslistados, nunca borrados). Los scrapes con `--max-products` no deslistan.
- Tras un scrape completo, las anomalías (una tienda que falla o un recuento
  sospechosamente bajo) y los **avisos de precio** disparan una notificación nativa de macOS.

### Scrape nocturno (launchd de macOS)

```bash
cp launchd/com.david.loja-scrapper.plist ~/Library/LaunchAgents/
launchctl load ~/Library/LaunchAgents/com.david.loja-scrapper.plist
```

Corre a las 04:30 (editable en vivo desde la página **Ajustes**); si el Mac estaba
dormido, se lanza al despertar. Logs en `data/scrape.log`. Un segundo agente
(`com.david.loja-dashboard`, KeepAlive) mantiene el dashboard en :8501 siempre.

## El dashboard

FastAPI (API JSON en `/api/*`) + SPA React/TypeScript (Vite, Tailwind v4), un solo
proceso en producción sirviendo ambos.

| Página | Qué hace |
|---|---|
| **Processos** | Scrape en vivo vía SSE; lanzar/parar por tienda; log en tiempo real; barras de frescura |
| **Catálogo** | Búsqueda FTS con filtros por tienda y promos |
| **Comparador** | Un producto en las 3 tiendas + el mejor €/kg-€/L (la *etiqueta*) |
| **Histórico** | Gráficas de evolución de precios por producto (Recharts) |
| **Alertas** | Lista de vigilancia de precios — avisa al alcanzar un objetivo o un mínimo histórico |
| **Assistente** | Preguntas en lenguaje natural sobre el catálogo, con cualquier modelo de IA |
| **Ajustes** | Categorías on/off por tienda, hora del scrape diario, mantenimiento de DB, export CSV, **config del proveedor de IA** |

### Modo desarrollo (hot reload)

```bash
# dos procesos
uv run uvicorn loja_scrapper.web.app:app --reload --port 8000   # API
cd frontend && npm run dev                                      # Vite :5173 (proxy /api -> :8000)
```

`npm run typecheck` corre `tsc --noEmit`. No hay suite de tests en Python.

## Asistente de IA — usa cualquier modelo (nube o local)

El asistente habla con los proveedores mediante la interfaz **compatible con
OpenAI**, así que OpenAI, OpenRouter, **Ollama**, **LM Studio**, vLLM, etc.
funcionan cambiando la URL base. El bucle de *function-calling* corre en el
servidor y transmite la respuesta; consulta el catálogo con las mismas
herramientas que el MCP, y cada respuesta se apoya en la frescura actual de los
datos por tienda.

Configura en **Ajustes → "Assistente IA"**:

| Proveedor | URL base | Modelo | Clave API |
|---|---|---|---|
| **LM Studio** | `http://localhost:1234/v1` | el id de modelo que muestra LM Studio (ej. `google/gemma-3-4b`) | *(vacío)* |
| **Ollama** | `http://localhost:11434/v1` | ej. `qwen2.5`, `llama3.1` | *(vacío)* |
| **OpenAI** | `https://api.openai.com/v1` | ej. `gpt-4o-mini` | tu clave |
| **OpenRouter** | `https://openrouter.ai/api/v1` | ej. `anthropic/claude-3.5-sonnet` | tu clave |

Luego **Guardar → Testar ligação** (verde = OK) y usa la página **Assistente**.

- **Los modelos locales no necesitan clave** — deja el campo vacío.
- **Las claves de la nube se guardan en el Llavero de macOS** (servicio
  `loja-scrapper-assistant`), nunca en el repo ni en `config.json`. La API solo
  devuelve una cola enmascarada (`••••1234`); guardar con el campo de clave vacío
  conserva la existente.
- **Aviso sobre herramientas:** el asistente siempre ofrece herramientas para que
  el modelo obtenga precios reales. Los modelos pequeños (ej. Gemma 3 4B) las usan
  de forma poco fiable y pueden responder sin consultar. Para mejores resultados
  usa un modelo capaz de *function-calling* (Qwen2.5-Instruct, Llama-3.1-Instruct,
  o cualquier modelo de nube puntero).

> El servidor MCP (para Claude) y este asistente integrado son independientes —
> puedes usar uno, otro o ambos.

## Avisos de precio (Alertas)

Guarda una búsqueda de producto (en portugués) con objetivos opcionales:

- **Objetivo €** — avisa cuando el match más barato baje hasta ese precio o menos.
- **Objetivo €/unidad** — igual, sobre el `unit_price` normalizado.
- **Sin objetivo** — avisa en un **mínimo histórico** real (el producto alcanza su
  precio más bajo registrado, exigiendo un precio anterior más alto).

Los avisos se evalúan tras cada **scrape nocturno completo** y se envían como
notificaciones de macOS. Una deduplicación por vigía evita repetir cada noche una
oferta sin cambios; si la oferta desaparece y vuelve, avisa de nuevo.

## Frescura de los datos (data-trust)

Un scraper que se rompe en silencio deja filas viejas (nunca un error). Por eso:

- `GET /api/health` informa el estado `ok` / `stale` (viejo) / `empty` (vacío) de cada tienda.
- La barra lateral muestra un aviso cuando alguna tienda está vieja/vacía;
  Processos muestra una insignia roja en la barra de frescura de esa tienda.
- El asistente inyecta la frescura actual en cada respuesta, así avisa en vez de
  citar precios viejos con confianza.

## Servidor MCP (Claude y otros clientes MCP)

```bash
# ejecutar suelto (stdio)
uv run python -m loja_scrapper.mcp_server

# registrar en Claude Code
claude mcp add --scope user loja-scrapper -- \
  ~/.local/bin/uv run --project ~/Documents/dev/loja-scrapper python -m loja_scrapper.mcp_server
```

Tools: `search_products`, `get_product`, `price_history`, `get_promotions`,
`db_stats`. (La lógica de lectura se comparte con el asistente vía `catalog.py`.)

## Configuración y datos

- **`data/loja.db`** — la base de datos. Cambia su ubicación con la env `LOJA_DB`.
- **`data/config.json`** — ajustes no secretos (categorías on/off, hora del scrape
  diario, URL base/modelo del proveedor de IA). Se crea en el primer uso.
- **Llavero de macOS** — solo la clave API del proveedor de IA.
- **`data/scrape.log`**, **`data/scrape.pid`** — estado de ejecución del scrape.

## Arquitectura (una línea por capa)

- **Scrapers** (`scrapers/`): base SFCC + una subclase por tienda; 1 req/s, backoff,
  UA de navegador. Registra tiendas nuevas en `scrapers/__init__.py::SCRAPERS` — todo
  lo demás deriva de ese dict.
- **DB** (`db.py`): esquema, upsert (histórico al cambiar), FTS5 (`remove_diacritics 2`).
- **Tools del catálogo** (`catalog.py`): lecturas canónicas compartidas por el MCP y el asistente.
- **Asistente** (`assistant/`): cliente compatible-OpenAI, clave en Llavero, bucle de herramientas en streaming.
- **Health / notify / watchlist** (`health.py`, `notify.py`, `watchlist.py`): data-trust + avisos.
- **Web** (`web/`): routers FastAPI en `/api/*` + la SPA compilada como catch-all.

El dashboard Streamlit retirado vive en [`legacy/`](legacy/) solo como referencia.
