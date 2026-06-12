"""Pydantic request bodies (responses are plain dicts/lists)."""

from __future__ import annotations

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
