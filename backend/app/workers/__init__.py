"""Background workers -- scheduled news ingestion and seeding.

Public API:
    run_ingestion(db_session, settings)  -- fetch + insert new stories
    seed_initial_stories(db_session, settings)  -- one-time seed from RSS
"""

from app.workers.ingest import (  # noqa: F401
    DEFAULT_RSS_FEEDS,
    fetch_newsapi,
    fetch_rss_feeds,
    run_ingestion,
)
from app.workers.seed import seed_initial_stories  # noqa: F401
