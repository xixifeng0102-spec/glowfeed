"""Recap Service -- caching and orchestration layer.

Handles the full lifecycle of a user recap:
    1. Determine the time window (``last_open_at`` to *now*).
    2. Check for a cached recap for this user in that window.
    3. If no cache hit, fetch eligible stories and generate a new recap.
    4. Persist the recap to the database so subsequent requests are instant.
"""

from __future__ import annotations

import logging
from datetime import datetime, timedelta, timezone
from typing import Any

from openai import AsyncOpenAI
from sqlalchemy import and_, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import Settings
from app.models.recap import Recap
from app.models.story import Story
from app.models.story_read import StoryRead
from app.models.user import User
from app.services.recap.generator import generate_recap

logger = logging.getLogger(__name__)

# Minimum window: if the user's last_open_at is very recent, fall back to
# this default window length so we always have a reasonable pool of stories.
DEFAULT_WINDOW_HOURS: int = 24


async def get_or_generate_recap(
    user: User,
    db: AsyncSession,
    settings: Settings,
    openai_client: AsyncOpenAI,
) -> dict[str, Any] | None:
    """Return a recap for the user, generating one if needed.

    Parameters
    ----------
    user:
        Authenticated user.
    db:
        Active async SQLAlchemy session.
    settings:
        App settings (thresholds for story eligibility).
    openai_client:
        Async OpenAI client.

    Returns
    -------
    dict | None
        Serialisable recap data, or ``None`` if no stories are available.
    """
    now = datetime.now(timezone.utc)

    # Determine the "since" boundary: max(last_open_at, last_read_at).
    # This gives a more meaningful recap window based on actual engagement.
    last_read_stmt = select(func.max(StoryRead.read_at)).where(
        StoryRead.user_id == user.id
    )
    last_read_result = await db.execute(last_read_stmt)
    last_read_at = last_read_result.scalar_one_or_none()

    candidates = [t for t in [user.last_open_at, last_read_at] if t is not None]
    if candidates:
        from_time = max(candidates)
    else:
        from_time = now - timedelta(hours=DEFAULT_WINDOW_HOURS)

    # Clamp: never go further back than 72 hours.
    earliest_allowed = now - timedelta(hours=72)
    if from_time < earliest_allowed:
        from_time = earliest_allowed

    to_time = now

    # ── 1. Check for a cached recap within this window ────────────────────
    cached = await _find_cached_recap(db, user, from_time, to_time)
    if cached:
        logger.debug("Returning cached recap %s for user %s", cached.id, user.id)
        return _recap_to_dict(cached)

    # ── 2. Fetch eligible stories in the time window ──────────────────────
    stories = await _fetch_eligible_stories(db, settings, from_time, to_time)
    if not stories:
        logger.info("No eligible stories for recap (user %s, window %s-%s)", user.id, from_time, to_time)
        return None

    # ── 3. Generate recap via LLM ─────────────────────────────────────────
    recap_data = await generate_recap(user, stories, openai_client)
    if recap_data is None:
        return None

    # ── 4. Persist to DB ──────────────────────────────────────────────────
    recap = Recap(
        user_id=user.id,
        from_time=from_time,
        to_time=to_time,
        recap_text=recap_data["recap_text"],
        highlight_story_ids=recap_data["highlight_story_ids"],
    )
    db.add(recap)
    await db.commit()
    await db.refresh(recap)

    logger.info("Generated new recap %s for user %s", recap.id, user.id)
    return _recap_to_dict(recap)


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

async def _find_cached_recap(
    db: AsyncSession,
    user: User,
    from_time: datetime,
    to_time: datetime,
) -> Recap | None:
    """Look for an existing recap whose window overlaps significantly.

    We consider a recap "fresh" if it was created within the last 1 hour.
    """
    one_hour_ago = datetime.now(timezone.utc) - timedelta(hours=1)
    stmt = (
        select(Recap)
        .where(
            and_(
                Recap.user_id == user.id,
                Recap.created_at >= one_hour_ago,
            )
        )
        .order_by(Recap.created_at.desc())
        .limit(1)
    )
    result = await db.execute(stmt)
    return result.scalar_one_or_none()


async def _fetch_eligible_stories(
    db: AsyncSession,
    settings: Settings,
    from_time: datetime,
    to_time: datetime,
) -> list[Story]:
    """Return curated stories within the time window.

    "Eligible" means:
        - Not trump-related
        - Politics intensity below threshold
        - Positivity score at or above threshold
        - Has a plain summary (i.e. passed through the full pipeline)
        - Published (or created) within the window
    """
    stmt = (
        select(Story)
        .where(
            and_(
                Story.trump_related.is_(False),
                Story.politics_intensity < settings.POLITICS_INTENSITY_THRESHOLD,
                Story.positivity_score >= settings.POSITIVITY_SCORE_THRESHOLD,
                Story.summary_plain.isnot(None),
                Story.created_at >= from_time,
                Story.created_at <= to_time,
            )
        )
        .order_by(Story.positivity_score.desc())
        .limit(50)
    )
    result = await db.execute(stmt)
    return list(result.scalars().all())


def _recap_to_dict(recap: Recap) -> dict[str, Any]:
    """Serialise a Recap ORM instance to a plain dict."""
    return {
        "id": str(recap.id),
        "user_id": str(recap.user_id),
        "from_time": recap.from_time.isoformat(),
        "to_time": recap.to_time.isoformat(),
        "recap_text": recap.recap_text,
        "highlight_story_ids": recap.highlight_story_ids or [],
        "created_at": recap.created_at.isoformat(),
    }
