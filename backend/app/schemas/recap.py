"""Pydantic V2 schemas for recap-related responses."""

from __future__ import annotations

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict


class RecapRead(BaseModel):
    """Public representation of a recap."""

    model_config = ConfigDict(from_attributes=True)

    id: UUID
    user_id: UUID
    from_time: datetime
    to_time: datetime
    recap_text: str | None = None
    highlight_story_ids: list | None = None
    created_at: datetime
