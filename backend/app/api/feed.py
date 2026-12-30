"""Feed endpoint with cursor-based pagination and filtering."""

from __future__ import annotations

import logging
import uuid
from datetime import datetime

from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user, get_db
from app.core.config import settings
from app.models.story import Story
from app.models.user import User
from app.schemas.story import FeedResponse, StoryBrief

logger = logging.getLogger(__name__)
router = APIRouter(tags=["feed"])


@router.get("/feed", response_model=FeedResponse)
async def get_feed(
    topics: str | None = Query(None, description="Comma-separated topic categories"),
    limit: int = Query(20, ge=1, le=100),
    cursor: str | None = Query(None, description="Cursor (published_at ISO string) for pagination"),
    _current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Return a filtered, cursor-paginated news feed."""
    logger.info(
        "GET /feed — user=%s topics=%s limit=%d cursor=%s",
        _current_user.id, topics, limit, cursor,
    )

    # User preferences for filtering
    user_settings = _current_user.settings or {}
    no_politics = user_settings.get("no_politics", True)  # default ON

    stmt = (
        select(Story)
        .where(
            Story.trump_related.is_(False),
            Story.positivity_score >= settings.POSITIVITY_SCORE_THRESHOLD,
        )
        .order_by(Story.published_at.desc(), Story.id.desc())
    )

    # Only apply politics_intensity filter when "no politics" is enabled.
    # trump_related is always filtered regardless.
    if no_politics:
        stmt = stmt.where(
            Story.politics_intensity < settings.POLITICS_INTENSITY_THRESHOLD,
        )

    # Topic filtering
    if topics:
        topic_list = [t.strip() for t in topics.split(",") if t.strip()]
        if topic_list:
            stmt = stmt.where(Story.category.in_(topic_list))

    # Cursor-based pagination: cursor = ISO datetime of last seen published_at
    if cursor:
        try:
            cursor_dt = datetime.fromisoformat(cursor)
        except ValueError:
            # Fall back: treat cursor as a UUID and look up the story
            try:
                cursor_uuid = uuid.UUID(cursor)
                cursor_story = await db.get(Story, cursor_uuid)
                if cursor_story and cursor_story.published_at:
                    cursor_dt = cursor_story.published_at
                else:
                    cursor_dt = None
            except ValueError:
                cursor_dt = None

        if cursor_dt is not None:
            stmt = stmt.where(Story.published_at < cursor_dt)

    # Blocked keyword filtering is handled client-side for instant UX.
    stmt = stmt.limit(limit + 1)

    result = await db.execute(stmt)
    rows = list(result.scalars().all())

    has_next = len(rows) > limit
    stories = rows[:limit]

    next_cursor: str | None = None
    if has_next and stories:
        last = stories[-1]
        next_cursor = (
            last.published_at.isoformat() if last.published_at else str(last.id)
        )

    logger.info("GET /feed — returning %d stories, has_next=%s", len(stories), has_next)
    return FeedResponse(
        stories=[StoryBrief.model_validate(s) for s in stories],
        next_cursor=next_cursor,
    )
