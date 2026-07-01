"""Assistant settings: provider config + Keychain-stored API key.

Chat lives in a later task; this router only manages configuration. Security:
the API key is write-only — GET returns a masked tail, never the secret; the
key is never logged or echoed in error messages.
"""

from __future__ import annotations

import json
from collections.abc import Iterator

from fastapi import APIRouter, HTTPException
from fastapi.responses import StreamingResponse

from loja_scrapper import DB_PATH
from loja_scrapper.assistant import agent, client, settings
from loja_scrapper.db import connect

from ..schemas import AssistantSettings, ChatRequest

router = APIRouter(prefix="/api/assistant", tags=["assistant"])

_MASK_PREFIX = "••••"


def _public_view() -> dict:
    """Settings safe to return to the client — never includes the raw key."""
    s = settings.load()
    return {
        "configured": settings.is_configured(),
        "provider_label": s["provider_label"],
        "base_url": s["base_url"],
        "model": s["model"],
        "has_key": settings.get_key() is not None,
        "key_masked": settings.masked_key(),
    }


@router.get("/settings")
def get_settings() -> dict:
    return _public_view()


@router.put("/settings")
def put_settings(body: AssistantSettings) -> dict:
    settings.save(body.provider_label, body.base_url, body.model)

    # Only touch the stored key when a real new key is supplied. Empty/omitted
    # leaves it as-is; a masked echo from the UI is ignored, never re-stored.
    key = (body.api_key or "").strip()
    if key and not key.startswith(_MASK_PREFIX):
        try:
            settings.set_key(key)
        except Exception as e:  # noqa: BLE001
            raise HTTPException(500, f"Não foi possível guardar a chave: {type(e).__name__}") from e
    return _public_view()


@router.delete("/key")
def delete_key() -> dict:
    removed = settings.delete_key()
    return {"removed": removed, **_public_view()}


@router.post("/test")
def test_connection() -> dict:
    ok, error = client.test_connection()
    return {"ok": ok, "error": error}


@router.post("/chat")
def chat(body: ChatRequest) -> StreamingResponse:
    """Stream the assistant's answer as SSE frames (token/tool/error/done).

    Uses its own DB connection for the lifetime of the stream — a per-request
    dependency would be torn down before streaming finishes.
    """
    history = [{"role": m.role, "content": m.content} for m in body.messages]

    def gen() -> Iterator[str]:
        # gen() runs lazily, after headers are sent — so a connect() failure here
        # must surface as an SSE error frame, not an opaque broken stream.
        try:
            conn = connect(DB_PATH)
        except Exception as e:  # noqa: BLE001
            payload = json.dumps({"message": f"{type(e).__name__}: {e}"}, ensure_ascii=False)
            yield f"event: error\ndata: {payload}\n\n"
            return
        try:
            yield from agent.run_chat(history, conn, lang=body.lang)
        finally:
            conn.close()

    return StreamingResponse(
        gen(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )
