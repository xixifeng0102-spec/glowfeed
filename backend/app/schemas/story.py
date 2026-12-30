"""Pydantic V2 schemas for story-related requests and responses."""

from __future__ import annotations

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict


class StoryBrief(BaseModel):
    """Compact representation used in the feed list."""

    model_config = ConfigDict(from_attributes=True)

    id: UUID
    source: str | None = None
    title: str
    url: str | None = None
    published_at: datetime | None = None
    image_url: str | None = None
    category: str | None = None
    politics_intensity: float
    positivity_score: float
    trump_related: bool
    summary_plain: str | None = None
    summary_funny: str | None = None
    created_at: datetime


class StoryDetail(StoryBrief):
    """Full story representation including extracted content and emoji counts."""

    raw_snippet: str | None = None
    content_extracted: str | None = None
    emoji_counts: dict[str, int] = {}


class FeedResponse(BaseModel):
    """Paginated feed response."""

    stories: list[StoryBrief]
    next_cursor: str | None = None
