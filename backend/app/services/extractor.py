"""Article Content Extractor.

Uses trafilatura to fetch and extract clean article text from URLs.
Trafilatura is synchronous, so we run it in a thread executor to
avoid blocking the async event loop.
"""

from __future__ import annotations

import asyncio
import logging
from functools import partial

import trafilatura

logger = logging.getLogger(__name__)

# Maximum time (seconds) to spend fetching + extracting a single article.
_FETCH_TIMEOUT = 15


def _extract_sync(url: str) -> str | None:
    """Synchronous extraction — called inside a thread executor."""
    try:
        downloaded = trafilatura.fetch_url(url)
        if not downloaded:
            return None
        text = trafilatura.extract(
            downloaded,
            include_comments=False,
            include_tables=False,
            no_fallback=False,
        )
        return text or None
    except Exception as exc:
        logger.warning("trafilatura extraction failed for %s: %s", url, exc)
        return None


async def extract_article_content(url: str) -> str | None:
    """Extract clean article text from a URL.

    Runs trafilatura in a thread pool and applies a timeout so a single
    slow site cannot stall the entire ingestion run.

    Returns the extracted text, or None on failure / timeout.
    """
    if not url:
        return None

    loop = asyncio.get_running_loop()
    try:
        text = await asyncio.wait_for(
            loop.run_in_executor(None, partial(_extract_sync, url)),
            timeout=_FETCH_TIMEOUT,
        )
        if text:
            logger.debug("Extracted %d chars from %s", len(text), url)
        return text
    except asyncio.TimeoutError:
        logger.warning("Content extraction timed out for %s", url)
        return None
    except Exception as exc:
        logger.warning("Content extraction error for %s: %s", url, exc)
        return None
