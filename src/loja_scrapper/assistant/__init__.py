"""In-app AI assistant: provider-agnostic (OpenAI-compatible) chat over the catalog.

Provider config (base_url, model, label) is non-secret and lives in
``data/config.json``; the API key is a secret and lives in the macOS Keychain
(via ``keyring``), never on disk in this repo. See ``settings.py``.
"""
