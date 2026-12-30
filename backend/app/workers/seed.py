"""Seed Data Script.

Fetches an initial batch of stories from RSS feeds and optionally runs the
pipeline on them.  Useful for first-time setup or demo environments.

Usage (from project root):
    python -m app.workers.seed
"""

from __future__ import annotations

import asyncio
import logging
from typing import Any

import feedparser
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import Settings, settings as app_settings
from app.core.database import async_session_factory
from app.models.story import Story
from app.workers.ingest import DEFAULT_RSS_FEEDS, _normalise_rss_entry

logger = logging.getLogger(__name__)

# Additional curated RSS feeds to boost the seed corpus.
SEED_RSS_FEEDS: list[str] = DEFAULT_RSS_FEEDS


async def seed_initial_stories(
    db_session: AsyncSession,
    settings: Settings,
    run_pipeline_after: bool = False,
) -> int:
    """Fetch stories from RSS feeds and insert them into the database.

    Parameters
    ----------
    db_session:
        Active async SQLAlchemy session.
    settings:
        Application settings (used when running the pipeline).
    run_pipeline_after:
        If ``True``, run the scoring/summary pipeline on newly-seeded stories.

    Returns
    -------
    int
        Number of new stories inserted.
    """
    articles: list[dict[str, Any]] = []

    for url in SEED_RSS_FEEDS:
        try:
            feed = feedparser.parse(url)
            source_name = feed.feed.get("title", url)
            for entry in feed.entries:
                articles.append(_normalise_rss_entry(entry, source_name))
        except Exception as exc:
            logger.error("Failed to parse seed feed %s: %s", url, exc)

    logger.info("Seed: fetched %d raw articles from RSS feeds", len(articles))

    # Deduplicate by URL.
    seen_urls: set[str] = set()
    unique: list[dict[str, Any]] = []
    for art in articles:
        url = art.get("url")
        if not url or url in seen_urls:
            continue
        seen_urls.add(url)
        unique.append(art)

    if not unique:
        logger.warning("Seed: no articles to insert.")
        return 0

    # Check existing URLs.
    urls = [a["url"] for a in unique]
    result = await db_session.execute(
        select(Story.url).where(Story.url.in_(urls))
    )
    existing_urls: set[str] = {row[0] for row in result.all() if row[0]}

    new_count = 0
    for art in unique:
        if art["url"] in existing_urls:
            continue
        story = Story(
            source=art.get("source"),
            title=art["title"],
            url=art["url"],
            published_at=art.get("published_at"),
            raw_snippet=art.get("raw_snippet"),
            image_url=art.get("image_url"),
        )
        db_session.add(story)
        new_count += 1

    if new_count:
        await db_session.commit()

    logger.info("Seed: inserted %d new stories", new_count)

    # Optionally run the pipeline to score and summarise.
    if run_pipeline_after and new_count > 0:
        try:
            from openai import AsyncOpenAI

            from app.services.pipeline.runner import run_pipeline

            openai_client = AsyncOpenAI(api_key=settings.OPENAI_API_KEY)
            stats = await run_pipeline(db_session, settings, openai_client)
            logger.info("Seed pipeline: %s", stats.summary())
        except Exception as exc:
            logger.error("Seed pipeline failed: %s", exc)

    return new_count


# ---------------------------------------------------------------------------
# CLI entry point
# ---------------------------------------------------------------------------
async def _main() -> None:
    logging.basicConfig(level=logging.INFO, format="%(levelname)s: %(message)s")
    async with async_session_factory() as session:
        count = await seed_initial_stories(
            session,
            app_settings,
            run_pipeline_after=True,
        )
        print(f"Seeded {count} stories.")


if __name__ == "__main__":
    asyncio.run(_main())
