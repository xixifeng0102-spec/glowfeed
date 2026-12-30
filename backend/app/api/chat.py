"""Chat endpoints — AI-powered conversational news assistant."""

from __future__ import annotations

import logging
import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from openai import AsyncOpenAI
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user, get_db
from app.core.config import settings
from app.models.user import User
from app.schemas.chat import (
    ChatMessageRead,
    ChatMessageSend,
    ChatSessionCreate,
    ChatSessionRead,
)
from app.services.chat import ChatService

logger = logging.getLogger(__name__)
router = APIRouter(tags=["chat"])

# Module-level ChatService instance (shared across requests).
# The service keeps in-memory session state; the DB session is injected per-request.
_chat_service: ChatService | None = None


def _get_chat_service(db: AsyncSession) -> ChatService:
    """Get or create the module-level ChatService, injecting the current DB session."""
    global _chat_service
    if _chat_service is None:
        openai_client = AsyncOpenAI(api_key=settings.OPENAI_API_KEY)
        _chat_service = ChatService(openai_client, db, settings)
    else:
        # Update the DB session for the current request context.
        _chat_service._db = db
    return _chat_service


# ── POST /chat/session ────────────────────────────────────────────────────────
@router.post(
    "/chat/session",
    response_model=ChatSessionRead,
    status_code=status.HTTP_201_CREATED,
)
async def create_chat_session(
    body: ChatSessionCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Create a new chat session (optionally linked to a story)."""
    logger.info("POST /chat/session — user=%s story=%s", current_user.id, body.story_id)

    svc = _get_chat_service(db)
    session_id = await svc.create_session(current_user.id, body.story_id)

    return ChatSessionRead(
        session_id=uuid.UUID(session_id),
        user_id=current_user.id,
        story_id=body.story_id,
        created_at=datetime.now(timezone.utc),
    )


# ── POST /chat/{session_id}/message ──────────────────────────────────────────
@router.post(
    "/chat/{session_id}/message",
    response_model=ChatMessageRead,
)
async def send_chat_message(
    session_id: uuid.UUID,
    body: ChatMessageSend,
    _current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Send a message in a chat session and receive the AI assistant's reply."""
    logger.info("POST /chat/%s/message — user=%s content_len=%d", session_id, _current_user.id, len(body.content))

    svc = _get_chat_service(db)

    try:
        assistant_text = await svc.send_message(str(session_id), body.content)
    except KeyError:
        logger.warning("Chat session not found: %s", session_id)
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Chat session not found",
        )

    return ChatMessageRead(
        role="assistant",
        content=assistant_text,
        created_at=datetime.now(timezone.utc),
    )
