"""Story detail endpoint."""

from __future__ import annotations

import logging
import uuid
from collections import Counter
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from openai import AsyncOpenAI
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user, get_db
from app.core.config import settings
from app.models.emoji_comment import EmojiComment
from app.models.story import Story
from app.models.story_read import StoryRead
from app.models.user import User
from app.schemas.story import StoryDetail
from app.services.extractor import extract_article_content
from app.services.pipeline.stage_d import generate_summaries

logger = logging.getLogger(__name__)
router = APIRouter(tags=["stories"])


@router.get("/stories/{story_id}", response_model=StoryDetail)
async def get_story_detail(
    story_id: uuid.UUID,
    _current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Return full story detail including aggregated emoji counts."""
    logger.info("GET /stories/%s — user=%s", story_id, _current_user.id)
    story = await db.get(Story, story_id)
    if story is None:
        logger.warning("Story not found: %s", story_id)
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Story not found",
        )

    # Record that the user read this story (upsert: update read_at if exists)
    now = datetime.now(timezone.utc)
    upsert_stmt = pg_insert(StoryRead).values(
        user_id=_current_user.id,
        story_id=story_id,
        read_at=now,
    )
    upsert_stmt = upsert_stmt.on_conflict_do_update(
        constraint="uq_story_reads_user_story",
        set_={"read_at": now},
    )
    await db.execute(upsert_stmt)

    # On-demand extraction: if content is missing or empty, extract and cache it now.
    if not story.content_extracted and story.url:
        text = await extract_article_content(story.url)
        story.content_extracted = text or ""
        await db.commit()

    # On-demand summary generation: if scores pass thresholds but summaries
    # are missing (e.g. Stage D errored during pipeline), generate now and cache.
    if (
        not story.summary_plain
        and settings.OPENAI_API_KEY
        and story.positivity_score is not None
        and story.positivity_score >= settings.POSITIVITY_SCORE_THRESHOLD
        and story.politics_intensity is not None
        and story.politics_intensity <= settings.POLITICS_INTENSITY_THRESHOLD
    ):
        logger.info("On-demand summary generation for story %s", story_id)
        try:
            openai_client = AsyncOpenAI(api_key=settings.OPENAI_API_KEY)
            plain, funny = await generate_summaries(
                story.title,
                story.raw_snippet or story.content_extracted,
                openai_client,
            )
            story.summary_plain = plain
            story.summary_funny = funny
            await db.commit()
            logger.info("On-demand summary saved for story %s", story_id)
        except Exception as exc:
            logger.error("On-demand summary generation failed for %s: %s", story_id, exc)

    # Aggregate emoji counts
    emoji_stmt = select(EmojiComment.emoji).where(
        EmojiComment.story_id == story_id
    )
    result = await db.execute(emoji_stmt)
    emojis = [row[0] for row in result.all()]
    counts = dict(Counter(emojis))

    detail = StoryDetail.model_validate(story)
    detail.emoji_counts = counts
    logger.info("GET /stories/%s — returning story with %d emoji types", story_id, len(counts))
    return detail
