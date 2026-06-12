# loja-scrapper

MCP server + scrapers de catálogos de supermercados que sirven Vila Nova de
Famalicão. Los scrapers alimentan una base SQLite local; el MCP solo lee la
base, así las consultas desde Claude son instantáneas.

## Tiendas

| Tienda | Estado | Plataforma | Notas |
|---|---|---|---|
| Continente | ✅ fase 1 | SFCC (`Sites-continente-Site`) | €/kg del sitio, promos |
| Auchan | ✅ fase 1 | SFCC (`Sites-AuchanPT-Site`) | €/unidad del sitio |
| Pingo Doce | ✅ fase 1 | SFCC (`Sites-pingo-doce-Site`) | mercadao.pt redirige aquí desde 2025 |
| E.Leclerc | fase 2 | e-leclerc.pt | pendiente |
| Lidl | fase 3 | — | precios solo en app/folletos |
| Mercadona | fase 3 | — | **sin tienda online en Portugal**; solo folletos |

## Uso

```bash
# dependencias
uv sync

# scrape completo (≈10-20 min/tienda a 1 req/s)
uv run python -m loja_scrapper.run_scrape

# scrape de prueba
uv run python -m loja_scrapper.run_scrape --stores continente --max-products 50

# servidor MCP (stdio)
uv run python -m loja_scrapper.mcp_server
```

DB en `data/loja.db` (override: env `LOJA_DB`).

## Registro en Claude Code

```bash
claude mcp add --scope user loja-scrapper -- \
  ~/.local/bin/uv run --project ~/Documents/dev/loja-scrapper python -m loja_scrapper.mcp_server
```

Tools: `search_products`, `get_product`, `price_history`, `get_promotions`, `db_stats`.
Los nombres de producto están en portugués — buscar "azeite", no "aceite".

## Dashboard

Siempre activo en **http://localhost:8501** (launchd `com.david.loja-dashboard`,
KeepAlive). Páginas:

- **Procesos**: scrape en vivo (auto-refresh 3s), lanzar/parar por tienda, log.
- **Catálogo**: búsqueda FTS con filtros por tienda y promos.
- **Comparador**: un producto, 3 tiendas lado a lado + mejor €/kg-€/L.
- **Histórico**: gráficas de evolución de precios por producto.
- **Ajustes**: categorías on/off por tienda (`data/config.json`), horario del
  scrape diario (reescribe el plist), mantenimiento de DB, export CSV.

Manual: `uv run streamlit run dashboard.py`.

## Scraping diario (launchd)

```bash
cp launchd/com.david.loja-scrapper.plist ~/Library/LaunchAgents/
launchctl load ~/Library/LaunchAgents/com.david.loja-scrapper.plist
```

Corre a las 04:30; si el Mac duerme, launchd lo lanza al despertar. Logs en
`data/scrape.log`.

## Diseño

- **Etiqueta**: 1 req/s por sitio, backoff exponencial, User-Agent de navegador.
- **Histórico**: fila en `price_history` solo cuando el precio cambia.
- **Matching entre tiendas**: ninguno server-side — el MCP devuelve candidatos
  con `unit_price` normalizado (€/kg, €/L) y Claude compara.
- **FTS5** con `remove_diacritics 2`: "agua" encuentra "Água".
- Productos no vistos en un scrape completo (≥500 productos) se marcan
  `active=0` (delistados), nunca se borran.

Las tres tiendas de fase 1 corren Salesforce Commerce Cloud, así que comparten
scraper base ([base.py](src/loja_scrapper/scrapers/base.py)): paginación de
`Search-UpdateGrid`, resolución de cgid desde páginas SEO y rate limiting.
