"""OpenAI-compatible client factory.

One code path for every provider: cloud (OpenAI, OpenRouter, Anthropic's compat
endpoint, …) and local runners (Ollama, LM Studio, vLLM) all speak the OpenAI
chat-completions + tools API. Provider == ``{base_url, model, key}``; we just
swap ``base_url`` and key. Local runners need no key, so a placeholder is sent.
"""

from __future__ import annotations

from typing import TYPE_CHECKING

from . import settings

if TYPE_CHECKING:
    from openai import OpenAI


class AssistantNotConfigured(RuntimeError):
    """Raised when no provider base_url/model has been configured yet."""


def make_client() -> tuple["OpenAI", str]:
    """Build an OpenAI-compatible client + model name from current settings.

    Raises ``AssistantNotConfigured`` if base_url/model are missing.
    """
    s = settings.load()
    if not (s["base_url"] and s["model"]):
        raise AssistantNotConfigured(
            "Assistente não configurado: defina base_url e modelo em Ajustes."
        )
    from openai import OpenAI

    # Local/keyless servers reject an empty key string; send a harmless placeholder.
    key = settings.get_key() or "not-needed"
    # Bound wall-clock per request: the SDK default is 600s with 2 retries, so a
    # hung provider could otherwise pin a whole 8-round turn for minutes.
    client = OpenAI(base_url=s["base_url"], api_key=key, timeout=120.0, max_retries=1)
    return client, s["model"]


def test_connection() -> tuple[bool, str | None]:
    """Minimal round-trip to verify base_url/model/key. Returns (ok, error).

    The error string is sanitised: we never put the key in messages, and we
    surface only the exception type + its text (providers don't echo the key).
    """
    try:
        client, model = make_client()
        client.chat.completions.create(
            model=model,
            messages=[{"role": "user", "content": "ping"}],
            max_tokens=1,
        )
        return True, None
    except AssistantNotConfigured as e:
        return False, str(e)
    except Exception as e:  # noqa: BLE001 — report any provider/network failure
        return False, f"{type(e).__name__}: {e}"
