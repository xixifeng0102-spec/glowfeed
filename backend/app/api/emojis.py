"""Emoji reaction endpoints for stories."""

from __future__ import annotations

import logging
import uuid
from collections import Counter

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user, get_db
from app.models.emoji_comment import EmojiComment
from app.models.story import Story
from app.models.user import User
from app.schemas.emoji import EmojiCountsResponse, EmojiCreate, EmojiRead

logger = logging.getLogger(__name__)
router = APIRouter(tags=["emojis"])


async def _ensure_story_exists(story_id: uuid.UUID, db: AsyncSession) -> Story:
    """Return the story or raise 404."""
    story = await db.get(Story, story_id)
    if story is None:
        logger.warning("Story not found for emoji request: %s", story_id)
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Story not found",
        )
    return story


# ── GET /stories/{story_id}/emojis ────────────────────────────────────────────
@router.get("/stories/{story_id}/emojis", response_model=EmojiCountsResponse)
async def get_emoji_counts(
    story_id: uuid.UUID,
    _current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Return aggregated emoji counts for a story."""
    logger.info("GET /stories/%s/emojis — user=%s", story_id, _current_user.id)
    await _ensure_story_exists(story_id, db)

    stmt = select(EmojiComment.emoji).where(EmojiComment.story_id == story_id)
    result = await db.execute(stmt)
    emojis = [row[0] for row in result.all()]
    counts = dict(Counter(emojis))

    logger.info("GET /stories/%s/emojis — %d emoji types", story_id, len(counts))
    return EmojiCountsResponse(story_id=story_id, counts=counts)


# ── POST /stories/{story_id}/emojis ───────────────────────────────────────────
@router.post(
    "/stories/{story_id}/emojis",
    response_model=EmojiRead,
    status_code=status.HTTP_201_CREATED,
)
async def post_emoji(
    story_id: uuid.UUID,
    body: EmojiCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Add an emoji reaction to a story."""
    logger.info("POST /stories/%s/emojis — user=%s emoji=%s", story_id, current_user.id, body.emoji)
    await _ensure_story_exists(story_id, db)

    comment = EmojiComment(
        story_id=story_id,
        user_id=current_user.id,
        emoji=body.emoji,
    )
    db.add(comment)
    await db.flush()

    logger.info("Emoji added: id=%s story=%s", comment.id, story_id)
    return EmojiRead.model_validate(comment)
