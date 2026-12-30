"""Pydantic V2 schemas for chat-related requests and responses."""

from __future__ import annotations

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict


class ChatSessionCreate(BaseModel):
    """Body for ``POST /chat/session``."""

    story_id: UUID | None = None


class ChatSessionRead(BaseModel):
    """Returned after session creation."""

    model_config = ConfigDict(from_attributes=True)

    session_id: UUID
    user_id: UUID
    story_id: UUID | None = None
    created_at: datetime


class ChatMessageSend(BaseModel):
    """Body for ``POST /chat/{session_id}/message``."""

    content: str


class ChatMessageRead(BaseModel):
    """Single message in a chat session."""

    role: str  # "user" | "assistant"
    content: str
    created_at: datetime
