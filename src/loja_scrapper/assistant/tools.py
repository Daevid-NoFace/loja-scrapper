"""LLM tool registry over the canonical catalog reads.

One definition per tool: the OpenAI-format JSON schema sent to the model, plus a
dispatcher that validates/whitelists arguments and calls into ``catalog``. The
same ``catalog`` functions back the MCP server, so there is a single source of
read logic. Dispatch never raises: bad args / failures come back as
``{"error": ...}`` so the model can recover instead of killing the stream.
"""

from __future__ import annotations

import json
import sqlite3
from typing import Any, Callable

from .. import catalog
from ..scrapers import SCRAPERS

VALID_STORES: tuple[str, ...] = tuple(SCRAPERS)


def _clean_stores(value: Any) -> list[str] | None:
    """Whitelist a model-supplied store list against known stores."""
    if not isinstance(value, list):
        return None
    cleaned = [s for s in value if s in VALID_STORES]
    return cleaned or None


def _as_int(value: Any, default: int) -> int:
    try:
        return int(value)
    except (TypeError, ValueError):
        return default


# ---- tool implementations (conn, args) -> JSON-serialisable result -----------


def _search(conn: sqlite3.Connection, a: dict) -> Any:
    return catalog.search_products(
        conn,
        str(a.get("query", "")),
        stores=_clean_stores(a.get("stores")),
        only_promos=bool(a.get("only_promos", False)),
        limit=_as_int(a.get("limit", 20), 20),
    )


def _get_product(conn: sqlite3.Connection, a: dict) -> Any:
    return catalog.get_product(conn, _as_int(a.get("product_id"), 0))


def _price_history(conn: sqlite3.Connection, a: dict) -> Any:
    return catalog.price_history(
        conn, _as_int(a.get("product_id"), 0), days=_as_int(a.get("days", 90), 90)
    )


def _promotions(conn: sqlite3.Connection, a: dict) -> Any:
    cat = a.get("category_contains")
    return catalog.get_promotions(
        conn,
        stores=_clean_stores(a.get("stores")),
        category_contains=str(cat) if cat else None,
        limit=_as_int(a.get("limit", 50), 50),
    )


def _db_stats(conn: sqlite3.Connection, a: dict) -> Any:
    return catalog.db_stats(conn)


_STORE_ENUM = {"type": "string", "enum": list(VALID_STORES)}

#: OpenAI-format tool schemas advertised to the model.
TOOL_SCHEMAS: list[dict] = [
    {
        "type": "function",
        "function": {
            "name": "search_products",
            "description": (
                "Pesquisa full-text no catálogo (insensível a acentos). Os nomes "
                "estão em português — traduza os termos (ex. 'olive oil' -> 'azeite'). "
                "Devolve preço, promo e unit_price (€/kg, €/L) para comparar lojas."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "query": {"type": "string", "description": "Termos em português."},
                    "stores": {"type": "array", "items": _STORE_ENUM},
                    "only_promos": {"type": "boolean"},
                    "limit": {"type": "integer", "minimum": 1, "maximum": 100},
                },
                "required": ["query"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_product",
            "description": "Detalhe de um produto pelo seu id interno (de uma pesquisa).",
            "parameters": {
                "type": "object",
                "properties": {"product_id": {"type": "integer"}},
                "required": ["product_id"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "price_history",
            "description": "Histórico de alterações de preço de um produto (id interno).",
            "parameters": {
                "type": "object",
                "properties": {
                    "product_id": {"type": "integer"},
                    "days": {"type": "integer", "minimum": 1, "maximum": 3650},
                },
                "required": ["product_id"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_promotions",
            "description": "Promoções atuais, ordenadas pela maior percentagem de desconto.",
            "parameters": {
                "type": "object",
                "properties": {
                    "stores": {"type": "array", "items": _STORE_ENUM},
                    "category_contains": {"type": "string"},
                    "limit": {"type": "integer", "minimum": 1, "maximum": 200},
                },
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "db_stats",
            "description": (
                "Frescura dos dados: produtos por loja, promoções e última atualização "
                "(last_updated). Use para avisar se os dados de uma loja estão velhos."
            ),
            "parameters": {"type": "object", "properties": {}},
        },
    },
]

_DISPATCH: dict[str, Callable[[sqlite3.Connection, dict], Any]] = {
    "search_products": _search,
    "get_product": _get_product,
    "price_history": _price_history,
    "get_promotions": _promotions,
    "db_stats": _db_stats,
}


def dispatch(name: str, args_json: str, conn: sqlite3.Connection) -> Any:
    """Run a tool by name with JSON-string args. Never raises."""
    fn = _DISPATCH.get(name)
    if fn is None:
        return {"error": f"ferramenta desconhecida: {name}"}
    try:
        args = json.loads(args_json) if (args_json or "").strip() else {}
    except json.JSONDecodeError:
        return {"error": "argumentos inválidos (JSON malformado)"}
    if not isinstance(args, dict):
        return {"error": "argumentos inválidos (esperado objeto)"}
    try:
        return fn(conn, args)
    except Exception as e:  # noqa: BLE001 — surface to the model, never crash the stream
        return {"error": f"{type(e).__name__}: {e}"}


def summarize(name: str, result: Any) -> str:
    """Short human label for the tool-call chip shown in the UI."""
    if isinstance(result, dict) and "error" in result:
        return result["error"]
    if isinstance(result, list):
        return f"{len(result)} resultado(s)"
    if name == "db_stats" and isinstance(result, dict):
        return f"{len(result.get('stores', []))} loja(s)"
    if result is None:
        return "sem resultado"
    return "1 resultado"
