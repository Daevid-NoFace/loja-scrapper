"""Streaming function-calling loop for the in-app assistant.

``run_chat`` yields Server-Sent-Event frames (the route wraps it in a
StreamingResponse). Event types:

- ``token``     ``{"text": "..."}``  incremental answer text
- ``reasoning`` ``{"text": "..."}``  incremental thinking (reasoning models)
- ``tool``      ``{"name","args","summary"}``  a tool call just executed
- ``error``     ``{"message": "..."}``  fatal, sanitised (never includes the key)
- ``done``      ``{"truncated": bool}``  end of turn

Safety caps: at most ``MAX_ROUNDS`` model↔tool rounds and ``MAX_TOKENS`` output
tokens per model call, so a model stuck calling tools can't loop forever or
hammer the DB / burn the key's quota.
"""

from __future__ import annotations

import json
import sqlite3
from collections.abc import Iterator

from .. import health
from .client import AssistantNotConfigured, make_client
from .tools import TOOL_SCHEMAS, dispatch, summarize

MAX_ROUNDS = 8
# Generous so reasoning models (which spend tokens "thinking" before any answer)
# still reach a final response within a round.
MAX_TOKENS = 2048
MAX_HISTORY = 24  # trailing messages kept from the client

# Reply language follows the dashboard's language setting (pt default).
_REPLY_LANG = {
    "pt": "Responde em português de Portugal, de forma concisa.",
    "es": "Responde en español, de forma concisa.",
    "en": "Reply in English, concisely.",
}


def system_prompt(lang: str = "pt") -> str:
    reply = _REPLY_LANG.get(lang, _REPLY_LANG["pt"])
    return (
        "És o assistente de um comparador de preços de supermercados que servem Vila "
        f"Nova de Famalicão (Portugal): Continente, Auchan e Pingo Doce. {reply}\n"
        "- Os nomes dos produtos estão em português: traduz os termos da pergunta "
        "(ex. 'aceite de oliva'/'olive oil' -> 'azeite').\n"
        "- Usa SEMPRE as ferramentas para obter preços reais; nunca inventes valores "
        "nem ids de produto.\n"
        "- Para comparar entre lojas, compara o unit_price (€/kg ou €/L), não o preço "
        "absoluto.\n"
        "- Repara no campo last_seen / em db_stats: se os dados de uma loja estiverem "
        "desatualizados (vários dias), avisa o utilizador de que podem estar velhos."
    )


def _sse(event: str, data: dict) -> str:
    return f"event: {event}\ndata: {json.dumps(data, ensure_ascii=False)}\n\n"


def run_chat(
    history: list[dict], conn: sqlite3.Connection, lang: str = "pt"
) -> Iterator[str]:
    """Drive the model↔tool loop, yielding SSE frames. Never raises."""
    try:
        client, model = make_client()
    except AssistantNotConfigured as e:
        yield _sse("error", {"message": str(e)})
        return

    # Ground every turn in real freshness so the assistant can't confidently
    # answer off a silently-stale store (data-trust).
    note = health.freshness_note(conn)
    base = system_prompt(lang)
    system = f"{base}\n\n{note}" if note else base
    messages: list[dict] = [{"role": "system", "content": system}]
    messages += history[-MAX_HISTORY:]

    try:
        for round_i in range(MAX_ROUNDS):
            stream = client.chat.completions.create(
                model=model,
                messages=messages,
                tools=TOOL_SCHEMAS,
                tool_choice="auto",
                stream=True,
                max_tokens=MAX_TOKENS,
            )

            content = ""
            calls: dict[int, dict] = {}  # streamed tool-call fragments, by index
            finish: str | None = None
            for chunk in stream:
                if not chunk.choices:
                    continue
                choice = chunk.choices[0]
                delta = choice.delta
                if getattr(delta, "content", None):
                    content += delta.content
                    yield _sse("token", {"text": delta.content})
                # Reasoning models (e.g. Gemma 4, via LM Studio) stream their
                # thinking in reasoning_content/reasoning, not content — surface it
                # so the turn isn't a blank, frozen-looking wait.
                rthink = getattr(delta, "reasoning_content", None) or getattr(
                    delta, "reasoning", None
                )
                if rthink:
                    yield _sse("reasoning", {"text": rthink})
                for tc in getattr(delta, "tool_calls", None) or []:
                    slot = calls.setdefault(tc.index, {"id": "", "name": "", "args": ""})
                    if tc.id:
                        slot["id"] = tc.id
                    if tc.function and tc.function.name:
                        slot["name"] = tc.function.name
                    if tc.function and tc.function.arguments:
                        slot["args"] += tc.function.arguments
                if choice.finish_reason:
                    finish = choice.finish_reason

            if not calls:
                # Plain answer — turn complete (truncated if the token cap hit).
                yield _sse("done", {"truncated": finish == "length"})
                return

            # Some OpenAI-compatible local servers (Ollama, LM Studio…) omit the
            # tool-call id. Synthesise a stable, unique one so the assistant/tool
            # message pairing stays valid — and parallel calls don't collide on an
            # empty id — when these messages are sent back on the next round.
            for idx, c in calls.items():
                if not c["id"]:
                    c["id"] = f"call_{round_i}_{idx}"

            # Record the assistant's tool-call request, then execute each call.
            messages.append(
                {
                    "role": "assistant",
                    "content": content or None,
                    "tool_calls": [
                        {
                            "id": c["id"],
                            "type": "function",
                            "function": {"name": c["name"], "arguments": c["args"]},
                        }
                        for c in calls.values()
                    ],
                }
            )
            for c in calls.values():
                result = dispatch(c["name"], c["args"], conn)
                yield _sse(
                    "tool",
                    {"name": c["name"], "args": c["args"], "summary": summarize(c["name"], result)},
                )
                messages.append(
                    {
                        "role": "tool",
                        "tool_call_id": c["id"],
                        "content": json.dumps(result, ensure_ascii=False, default=str),
                    }
                )

        # Ran out of rounds with tools still pending.
        yield _sse("done", {"truncated": True})
    except Exception as e:  # noqa: BLE001 — provider/network failure, sanitised
        yield _sse("error", {"message": f"{type(e).__name__}: {e}"})
