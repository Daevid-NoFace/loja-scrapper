"""Runtime config shared by scrapers and dashboard (data/config.json)."""

from __future__ import annotations

import json
from pathlib import Path

from . import DB_PATH

CONFIG_PATH = DB_PATH.parent / "config.json"

DEFAULTS: dict = {
    # store -> list of category slugs/cgids the user switched off
    "disabled_categories": {},
    # store -> last known full category list (feeds the dashboard checkboxes)
    "available_categories": {},
    "schedule": {"hour": 4, "minute": 30},
}


def load() -> dict:
    cfg = json.loads(json.dumps(DEFAULTS))  # deep copy
    if CONFIG_PATH.exists():
        try:
            cfg.update(json.loads(CONFIG_PATH.read_text()))
        except (json.JSONDecodeError, OSError):
            pass
    return cfg


def save(cfg: dict) -> None:
    CONFIG_PATH.parent.mkdir(parents=True, exist_ok=True)
    CONFIG_PATH.write_text(json.dumps(cfg, indent=2, ensure_ascii=False))


def disabled_for(store: str) -> set[str]:
    return set(load().get("disabled_categories", {}).get(store, []))


def record_available(store: str, categories: list[str]) -> None:
    cfg = load()
    cfg.setdefault("available_categories", {})[store] = sorted(categories)
    save(cfg)
