"""News Ingestion Worker.

Fetches news from two sources:
    1. **NewsAPI.org** -- top headlines and positive-news queries.
    2. **RSS feeds** -- curated list of positive-news outlets.

Stories are normalised into a common dict format, deduplicated by URL, and
inserted into the ``stories`` table.  Already-seen URLs are silently
skipped so the worker is safe to run on a schedule.
"""

from __future__ import annotations

import asyncio
import logging
from datetime import datetime, timezone
from typing import Any

import feedparser
import httpx
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import Settings
from app.models.story import Story
from app.services.extractor import extract_article_content

logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# Default RSS feeds -- curated positive-news sources.
# ---------------------------------------------------------------------------
DEFAULT_RSS_FEEDS: list[str] = [
    "https://www.goodnewsnetwork.org/feed/",
    "https://www.positive.news/feed/",
    "https://reasonstobecheerful.world/feed/",
    "https://www.sunnyskyz.com/rss-full.xml",
    "https://www.happynews.com/feed/",
    "https://greatergood.berkeley.edu/feed/rss",
]


# ---------------------------------------------------------------------------
# NewsAPI fetcher
# ---------------------------------------------------------------------------
async def fetch_newsapi(
    api_key: str,
    page_size: int = 50,
) -> list[dict[str, Any]]:
    """Fetch articles from NewsAPI.org using both top-headlines and search.

    Returns a list of normalised dicts with keys:
        source, title, url, published_at, raw_snippet, image_url
    """
    if not api_key:
        logger.warning("NEWS_API_KEY is not set -- skipping NewsAPI fetch.")
        return []

    articles: list[dict[str, Any]] = []
    base_url = "https://newsapi.org/v2"

    async with httpx.AsyncClient(timeout=30.0) as client:
        # 1. Top headlines (general positive topics)
        endpoints = [
            (
                f"{base_url}/top-headlines",
                {
                    "apiKey": api_key,
                    "country": "us",
                    "category": "science",
                    "pageSize": page_size,
                },
            ),
            (
                f"{base_url}/top-headlines",
                {
                    "apiKey": api_key,
                    "country": "us",
                    "category": "health",
                    "pageSize": page_size,
                },
            ),
            # 2. Search for explicitly positive stories
            (
                f"{base_url}/everything",
                {
                    "apiKey": api_key,
                    "q": "good news OR positive OR uplifting OR heartwarming",
                    "language": "en",
                    "sortBy": "publishedAt",
                    "pageSize": page_size,
                },
            ),
        ]

        for url, params in endpoints:
            try:
                resp = await client.get(url, params=params)
                resp.raise_for_status()
                data = resp.json()

                for art in data.get("articles", []):
                    # NewsAPI sometimes returns placeholder articles.
                    if art.get("title") == "[Removed]":
                        continue
                    articles.append(_normalise_newsapi_article(art))

            except httpx.HTTPError as exc:
                logger.error("NewsAPI request failed (%s): %s", url, exc)
            except Exception as exc:
                logger.exception("Unexpected error fetching from NewsAPI: %s", exc)

    logger.info("NewsAPI: fetched %d raw articles", len(articles))
    return articles


def _normalise_newsapi_article(art: dict[str, Any]) -> dict[str, Any]:
    """Convert a single NewsAPI article dict to our internal format."""
    published_at = None
    if art.get("publishedAt"):
        try:
            published_at = datetime.fromisoformat(
                art["publishedAt"].replace("Z", "+00:00")
            )
        except (ValueError, TypeError):
            pass

    return {
        "source": art.get("source", {}).get("name", "NewsAPI"),
        "title": art.get("title", ""),
        "url": art.get("url"),
        "published_at": published_at,
        "raw_snippet": art.get("description"),
        "image_url": art.get("urlToImage"),
    }


# ---------------------------------------------------------------------------
# RSS feed fetcher
# ---------------------------------------------------------------------------
async def fetch_rss_feeds(
    feed_urls: list[str] | None = None,
) -> list[dict[str, Any]]:
    """Parse RSS feeds and return normalised article dicts.

    ``feedparser`` is synchronous, so this function runs it in a tight loop.
    For production use you might push individual feeds into a thread pool;
    for our volume it is fine as-is.
    """
    feed_urls = feed_urls or DEFAULT_RSS_FEEDS
    articles: list[dict[str, Any]] = []

    for url in feed_urls:
        try:
            feed = feedparser.parse(url)
            source_name = feed.feed.get("title", url)

            for entry in feed.entries:
                articles.append(
                    _normalise_rss_entry(entry, source_name)
                )

        except Exception as exc:
            logger.error("Failed to parse RSS feed %s: %s", url, exc)

    logger.info("RSS: fetched %d raw articles from %d feeds", len(articles), len(feed_urls))
    return articles


def _normalise_rss_entry(entry: dict[str, Any], source: str) -> dict[str, Any]:
    """Convert a feedparser entry to our internal format."""
    published_at = None
    if hasattr(entry, "published_parsed") and entry.published_parsed:
        try:
            from time import mktime
            published_at = datetime.fromtimestamp(
                mktime(entry.published_parsed),
                tz=timezone.utc,
            )
        except (TypeError, ValueError, OverflowError):
            pass

    # Try to extract an image from media content or enclosures.
    image_url = None
    if hasattr(entry, "media_content"):
        for media in entry.media_content:
            if media.get("medium") == "image" or (
                media.get("url", "").endswith((".jpg", ".jpeg", ".png", ".webp"))
            ):
                image_url = media["url"]
                break
    if not image_url and hasattr(entry, "enclosures"):
        for enc in entry.enclosures:
            if enc.get("type", "").startswith("image/"):
                image_url = enc.get("href") or enc.get("url")
                break

    return {
        "source": source,
        "title": entry.get("title", ""),
        "url": entry.get("link"),
        "published_at": published_at,
        "raw_snippet": entry.get("summary") or entry.get("description"),
        "image_url": image_url,
    }


# ---------------------------------------------------------------------------
# Main ingestion runner
# ---------------------------------------------------------------------------
async def run_ingestion(
    db_session: AsyncSession,
    settings: Settings,
) -> int:
    """Fetch from all sources, deduplicate, and insert new stories.

    Returns the number of newly inserted stories.
    """
    # Fetch from both sources concurrently.
    newsapi_articles = await fetch_newsapi(settings.NEWS_API_KEY)
    rss_articles = await fetch_rss_feeds()

    all_articles = newsapi_articles + rss_articles
    logger.info("Total raw articles fetched: %d", len(all_articles))

    # Deduplicate by URL within this batch.
    seen_urls: set[str] = set()
    unique_articles: list[dict[str, Any]] = []
    for art in all_articles:
        url = art.get("url")
        if not url or url in seen_urls:
            continue
        seen_urls.add(url)
        unique_articles.append(art)

    logger.info("Unique articles after dedup: %d", len(unique_articles))

    if not unique_articles:
        return 0

    # Check which URLs already exist in the database.
    urls = [art["url"] for art in unique_articles]
    result = await db_session.execute(
        select(Story.url).where(Story.url.in_(urls))
    )
    existing_urls: set[str] = {row[0] for row in result.all() if row[0]}

    # Filter to only genuinely new articles.
    new_articles = [art for art in unique_articles if art["url"] not in existing_urls]

    if not new_articles:
        logger.info("Ingestion complete: 0 new stories")
        return 0

    # Extract full article content for ALL new stories concurrently
    # before inserting, so every story arrives with content pre-cached.
    logger.info("Extracting content for %d new articles...", len(new_articles))
    contents = await asyncio.gather(
        *[extract_article_content(art["url"]) for art in new_articles]
    )

    # Only insert stories where content extraction succeeded.
    # Stories that block scraping are skipped entirely.
    inserted = 0
    for art, content in zip(new_articles, contents):
        if not content:
            logger.debug("Skipping (no content): %s", art["url"])
            continue

        story = Story(
            source=art.get("source"),
            title=art["title"],
            url=art["url"],
            published_at=art.get("published_at"),
            raw_snippet=art.get("raw_snippet"),
            image_url=art.get("image_url"),
            content_extracted=content,
            # Scores left as NULL — the pipeline will score via LLM.
            # Stories won't appear in the feed until properly scored.
        )
        db_session.add(story)
        inserted += 1

    if inserted:
        await db_session.commit()

    skipped = len(new_articles) - inserted
    logger.info(
        "Ingestion complete: %d new stories added, %d skipped (no content)",
        inserted,
        skipped,
    )

    return inserted


