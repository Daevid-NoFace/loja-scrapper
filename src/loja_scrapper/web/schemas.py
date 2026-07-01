"""Pydantic request bodies (responses are plain dicts/lists)."""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field


class StartScrape(BaseModel):
    stores: list[str] = Field(default_factory=list)  # [] / unknown ⇒ all stores


class CategoriesUpdate(BaseModel):
    store: str
    disabled: list[str] = Field(default_factory=list)


class ScheduleUpdate(BaseModel):
    hour: int = Field(ge=0, le=23)
    minute: int = Field(ge=0, le=59)


class PurgeRequest(BaseModel):
    days: int = Field(default=60, ge=1, le=3650)


class AssistantSettings(BaseModel):
    provider_label: str = ""
    base_url: str = ""
    model: str = ""
    # Write-only: omit / "" leaves the stored key untouched; a masked value
    # (starting with the bullet) is ignored so the UI can echo it back safely.
    api_key: str | None = None


class ChatMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=8000)


class ChatRequest(BaseModel):
    messages: list[ChatMessage] = Field(min_length=1, max_length=40)
    lang: Literal["pt", "es", "en"] = "pt"


class WatchCreate(BaseModel):
    query: str = Field(min_length=1, max_length=200)
    target_price: float | None = Field(default=None, gt=0)
    target_unit_price: float | None = Field(default=None, gt=0)
    stores: list[str] = Field(default_factory=list)


class WatchToggle(BaseModel):
    active: bool
