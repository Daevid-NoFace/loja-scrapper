"""Assistant settings: provider config + Keychain-stored API key.

Chat lives in a later task; this router only manages configuration. Security:
the API key is write-only — GET returns a masked tail, never the secret; the
key is never logged or echoed in error messages.
"""

from __future__ import annotations

from fastapi import APIRouter, HTTPException

from loja_scrapper.assistant import client, settings

from ..schemas import AssistantSettings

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
