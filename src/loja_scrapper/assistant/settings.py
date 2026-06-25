"""Assistant provider settings: non-secret config + Keychain-stored API key.

The provider is reached through the OpenAI-compatible interface, so the whole
config is just ``{provider_label, base_url, model}`` plus a key:

- ``base_url`` / ``model`` / ``provider_label`` → ``data/config.json`` (non-secret).
- API key → macOS Keychain via ``keyring`` (secret, never written to disk here).

Security invariants enforced by callers (the router): the key is write-only
across the API (GET never returns it, only a masked tail), never logged, and
never echoed in error messages.
"""

from __future__ import annotations

from loja_scrapper import config as cfg

#: Keychain coordinates for the single active provider key.
KEYRING_SERVICE = "loja-scrapper-assistant"
KEYRING_USER = "api_key"

_DEFAULTS = {"provider_label": "", "base_url": "", "model": ""}


def load() -> dict:
    """Non-secret provider config, merged over defaults. Never includes the key."""
    stored = cfg.load().get("assistant", {})
    return {**_DEFAULTS, **{k: stored.get(k, v) for k, v in _DEFAULTS.items()}}


def save(provider_label: str, base_url: str, model: str) -> None:
    config = cfg.load()
    config["assistant"] = {
        "provider_label": provider_label.strip(),
        "base_url": base_url.strip(),
        "model": model.strip(),
    }
    cfg.save(config)


def is_configured() -> bool:
    s = load()
    return bool(s["base_url"] and s["model"])


# ---- secret key (Keychain) ---------------------------------------------------


def get_key() -> str | None:
    """Read the API key from the Keychain, or None if unset/unavailable."""
    try:
        import keyring

        return keyring.get_password(KEYRING_SERVICE, KEYRING_USER) or None
    except Exception:
        # No keyring backend (headless/CI) — treat as no key rather than crash.
        return None


def set_key(key: str) -> None:
    import keyring

    keyring.set_password(KEYRING_SERVICE, KEYRING_USER, key)


def delete_key() -> bool:
    """Remove the stored key. Returns False if there was nothing to remove."""
    try:
        import keyring

        keyring.delete_password(KEYRING_SERVICE, KEYRING_USER)
        return True
    except Exception:
        return False


def masked_key() -> str | None:
    """Masked tail for display, e.g. ``••••a1b2``. Never returns the full key."""
    key = get_key()
    if not key:
        return None
    return "••••" + key[-4:] if len(key) >= 4 else "••••"
