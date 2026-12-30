"""Pydantic V2 schemas for emoji-related requests and responses."""

from __future__ import annotations

import re
from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, field_validator

# Covers the main emoji Unicode ranges (emoji presentation, supplemental symbols,
# skin-tone modifiers, dingbats, regional indicators, ZWJ sequences, etc.)
_EMOJI_PATTERN = re.compile(
    r"^["
    r"\U0001F600-\U0001F64F"  # emoticons
    r"\U0001F300-\U0001F5FF"  # misc symbols & pictographs
    r"\U0001F680-\U0001F6FF"  # transport & map symbols
    r"\U0001F1E0-\U0001F1FF"  # flags (regional indicators)
    r"\U0001F900-\U0001F9FF"  # supplemental symbols
    r"\U0001FA00-\U0001FA6F"  # chess symbols
    r"\U0001FA70-\U0001FAFF"  # symbols extended-A
    r"\U00002702-\U000027B0"  # dingbats
    r"\U000024C2-\U0001F251"  # enclosed characters
    r"\U0000FE0F"             # variation selector
    r"\U0000200D"             # ZWJ
    r"\U00002600-\U000026FF"  # misc symbols
    r"\U00002700-\U000027BF"  # dingbats range 2
    r"]+$"
)


class EmojiCreate(BaseModel):
    """Body for ``POST /stories/{id}/emojis``."""

    emoji: str

    @field_validator("emoji")
    @classmethod
    def validate_emoji_only(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("Emoji must not be empty")
        if len(v) > 10:
            raise ValueError("Emoji string must be at most 10 characters")
        if not _EMOJI_PATTERN.match(v):
            raise ValueError(
                "Only emoji characters are allowed — text is not permitted"
            )
        return v


class EmojiRead(BaseModel):
    """Single emoji comment representation."""

    model_config = ConfigDict(from_attributes=True)

    id: UUID
    story_id: UUID
    user_id: UUID
    emoji: str
    created_at: datetime


class EmojiCountsResponse(BaseModel):
    """Aggregated emoji counts for a story."""

    story_id: UUID
    counts: dict[str, int]
