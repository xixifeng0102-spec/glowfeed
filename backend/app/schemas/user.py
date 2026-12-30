"""Pydantic V2 schemas for user-related requests and responses."""

from __future__ import annotations

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict


class UserRead(BaseModel):
    """Public representation of a user."""

    model_config = ConfigDict(from_attributes=True)

    id: UUID
    created_at: datetime
    auth_provider: str
    last_open_at: datetime | None = None
    topic_preferences: dict | None = None
    blocked_keywords: list | None = None
    settings: dict | None = None


class PreferencesUpdate(BaseModel):
    """Body for ``PATCH /me/preferences``."""

    topic_preferences: dict | None = None
    blocked_keywords: list | None = None
    settings: dict | None = None
