"""Pipeline Orchestrator -- runs stages A-D on unprocessed stories.

This module ties the four pipeline stages together:

    A. Hard-block Trump / political keywords   (fast, free)
    B+C. Score politics, positivity, category  (gpt-4o-mini, 1 call)
    D. Generate plain + funny summaries        (gpt-4o, quality)

The orchestrator only processes stories that have not been scored yet
(``summary_plain IS NULL`` and ``trump_related = False``).  A configurable
batch size (default 20) prevents runaway API costs.

All thresholds are read from ``settings`` so they can be tuned via
environment variables without a code change.
"""

from __future__ import annotations

import logging
from dataclasses import dataclass, field

from openai import AsyncOpenAI
from sqlalchemy import and_, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import Settings
from app.models.story import Story
from app.services.pipeline.stage_a import is_hard_blocked
from app.services.pipeline.stage_bc import score_story
from app.services.pipeline.stage_d import generate_summaries

logger = logging.getLogger(__name__)

# Maximum number of stories to process in a single run.  This is the primary
# cost-control mechanism -- every story beyond Stage A incurs OpenAI API
# calls.
MAX_BATCH_SIZE: int = 20


@dataclass
class PipelineStats:
    """Accumulated statistics for a single pipeline run."""

    processed: int = 0
    blocked_stage_a: int = 0
    high_politics: int = 0
    low_positivity: int = 0
    published: int = 0
    errors: int = 0
    _details: list[str] = field(default_factory=list)

    def summary(self) -> str:
        return (
            f"Pipeline run complete: {self.processed} processed, "
            f"{self.blocked_stage_a} blocked (Stage A), "
            f"{self.high_politics} high-politics, "
            f"{self.low_positivity} low-positivity, "
            f"{self.published} published, "
            f"{self.errors} errors"
        )


async def _fetch_unprocessed_stories(
    db: AsyncSession,
    settings: Settings,
    batch_size: int,
) -> list[Story]:
    """Return up to *batch_size* stories that still need scoring.

    A story is considered "unprocessed" when its ``summary_plain`` is NULL,
    it has not been hard-blocked, **and** it either:
        - has not been scored yet (politics_intensity IS NULL), or
        - has scores that pass both thresholds (Stage D still pending).

    Stories already scored but filtered out by thresholds are excluded to
    avoid wasting batch slots on stories that will never get a summary.
    """
    stmt = (
        select(Story)
        .where(
            and_(
                Story.summary_plain.is_(None),
                Story.trump_related.is_(False),
                or_(
                    # Not yet scored at all — needs full pipeline
                    Story.politics_intensity.is_(None),
                    Story.positivity_score.is_(None),
                    # Scored and passing both thresholds — Stage D pending
                    and_(
                        Story.politics_intensity <= settings.POLITICS_INTENSITY_THRESHOLD,
                        Story.positivity_score >= settings.POSITIVITY_SCORE_THRESHOLD,
                    ),
                ),
            )
        )
        .order_by(Story.published_at.desc().nulls_last())
        .limit(batch_size)
    )
    result = await db.execute(stmt)
    return list(result.scalars().all())


async def run_pipeline(
    db: AsyncSession,
    settings: Settings,
    openai_client: AsyncOpenAI,
    batch_size: int = MAX_BATCH_SIZE,
) -> PipelineStats:
    """Execute the full A-D filtering pipeline on unprocessed stories.

    Parameters
    ----------
    db:
        An active async SQLAlchemy session.
    settings:
        Application settings (provides threshold values).
    openai_client:
        An ``AsyncOpenAI`` client used for stages B-D.
    batch_size:
        Maximum number of stories to process in this run.

    Returns
    -------
    PipelineStats
        Summary statistics of the run.
    """
    stats = PipelineStats()

    stories = await _fetch_unprocessed_stories(db, settings, batch_size)
    if not stories:
        logger.info("Pipeline: no unprocessed stories found — nothing to do.")
        return stats

    logger.info("Pipeline: processing batch of %d stories", len(stories))

    for story in stories:
        stats.processed += 1

        try:
            # ── Stage A: Hard block ──────────────────────────────────────
            if is_hard_blocked(story.title, story.raw_snippet, story.content_extracted):
                story.trump_related = True
                stats.blocked_stage_a += 1
                logger.debug("Stage A blocked: %s", story.title[:80])
                continue

            # ── Stage B+C: Combined scoring (single gpt-4o-mini call) ───
            # Skip if already scored by the pipeline (avoids wasteful
            # re-scoring on retry).  A non-null ``category`` proves the
            # pipeline has already scored this story.
            if (
                story.politics_intensity is not None
                and story.positivity_score is not None
                and story.category is not None
            ):
                politics_score = story.politics_intensity
                positivity = story.positivity_score
                logger.debug(
                    "Stage B+C skipped (already scored pol=%.2f pos=%.2f): %s",
                    politics_score, positivity, story.title[:80],
                )
            else:
                politics_score, positivity, category = await score_story(
                    story.title,
                    story.raw_snippet,
                    openai_client,
                )
                story.politics_intensity = politics_score
                story.positivity_score = positivity
                story.category = category

            if politics_score > settings.POLITICS_INTENSITY_THRESHOLD:
                stats.high_politics += 1
                logger.debug(
                    "Stage B+C filtered (politics=%.2f): %s",
                    politics_score,
                    story.title[:80],
                )
                continue

            if positivity < settings.POSITIVITY_SCORE_THRESHOLD:
                stats.low_positivity += 1
                logger.debug(
                    "Stage B+C filtered (positivity=%.2f): %s",
                    positivity,
                    story.title[:80],
                )
                continue

            # ── Stage D: Summarisation ───────────────────────────────────
            plain, funny = await generate_summaries(
                story.title,
                story.raw_snippet or story.content_extracted,
                openai_client,
            )
            story.summary_plain = plain
            story.summary_funny = funny
            stats.published += 1
            logger.debug("Published: %s", story.title[:80])

        except Exception as exc:
            stats.errors += 1
            logger.exception(
                "Unexpected error processing story %s: %s",
                story.id,
                exc,
            )

    # Persist all changes in one commit.
    await db.commit()

    logger.info(stats.summary())
    return stats
