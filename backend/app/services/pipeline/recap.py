"""Global Recap Generator — generates a shared recap from the newest stories.

Called after the pipeline finishes processing new stories. Produces a single
recap that is shared across all users (user_id = NULL in the recaps table).
"""

from __future__ import annotations

import logging
from datetime import datetime, timezone

from openai import AsyncOpenAI
from sqlalchemy import and_, delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import Settings
from app.models.recap import Recap
from app.models.story import Story

logger = logging.getLogger(__name__)

RECAP_STORY_COUNT = 10
OPENAI_MODEL = "gpt-4o"

SYSTEM_PROMPT = (
    "You are GlowFeed's catch-up narrator. You are warm, upbeat, and "
    "witty -- like a friend sharing good news over coffee. "
    "Summarise the highlights in exactly 2-3 short sentences. "
    "Never mention politics, politicians, Trump, or anything "
    "controversial. Be specific about the stories. End with something "
    "encouraging. Keep it brief."
)


async def _fetch_newest_stories(
    db: AsyncSession,
    settings: Settings,
    limit: int = RECAP_STORY_COUNT,
) -> list[Story]:
    """Fetch the newest published stories that pass all quality filters."""
    stmt = (
        select(Story)
        .where(
            and_(
                Story.trump_related.is_(False),
                Story.politics_intensity <= settings.POLITICS_INTENSITY_THRESHOLD,
                Story.positivity_score >= settings.POSITIVITY_SCORE_THRESHOLD,
                Story.summary_plain.isnot(None),
            )
        )
        .order_by(Story.created_at.desc())
        .limit(limit)
    )
    result = await db.execute(stmt)
    return list(result.scalars().all())


async def _call_openai(
    openai_client: AsyncOpenAI,
    stories: list[Story],
) -> str | None:
    """Call OpenAI to generate the recap text from story summaries."""
    story_lines = []
    for i, s in enumerate(stories, 1):
        summary = s.summary_plain or s.raw_snippet or s.title
        category = (s.category or "general").replace("_", " ").title()
        story_lines.append(f"{i}. [{category}] {s.title}\n   Summary: {summary}")

    user_prompt = (
        "Here are the latest positive news stories:\n\n"
        + "\n\n".join(story_lines)
        + "\n\nWrite the recap."
    )

    try:
        response = await openai_client.chat.completions.create(
            model=OPENAI_MODEL,
            messages=[
                {"role": "system", "content": SYSTEM_PROMPT},
                {"role": "user", "content": user_prompt},
            ],
            temperature=0.8,
            max_tokens=200,
        )
        return response.choices[0].message.content.strip()
    except Exception:
        logger.exception("OpenAI recap generation failed")
        return None


async def generate_global_recap(
    db: AsyncSession,
    settings: Settings,
    openai_client: AsyncOpenAI,
) -> bool:
    """Generate a global recap from the newest stories.

    Returns True if a new recap was created, False otherwise.
    """
    stories = await _fetch_newest_stories(db, settings)
    if not stories:
        logger.info("Global recap: no eligible stories found — skipping")
        return False

    logger.info("Global recap: generating from %d stories", len(stories))

    recap_text = await _call_openai(openai_client, stories)
    if not recap_text:
        logger.error("Global recap: OpenAI returned no text — skipping")
        return False

    now = datetime.now(timezone.utc)
    highlight_ids = [str(s.id) for s in stories]

    # Delete any previous global recaps (user_id IS NULL)
    await db.execute(
        delete(Recap).where(Recap.user_id.is_(None))
    )

    # Insert the new global recap
    new_recap = Recap(
        user_id=None,
        from_time=stories[-1].created_at,  # oldest story in the batch
        to_time=now,
        recap_text=recap_text,
        highlight_story_ids=highlight_ids,
    )
    db.add(new_recap)
    await db.commit()

    logger.info("Global recap created: %s", new_recap.id)
    return True
