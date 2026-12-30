"""GlowFeed — FastAPI application entry point."""

from __future__ import annotations

import asyncio
import logging
import time

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from slowapi.util import get_remote_address

from openai import AsyncOpenAI

from app.api import auth, chat, emojis, feed, stories
from app.core.config import settings
from app.core.database import async_session_factory
from app.services.pipeline.recap import generate_global_recap
from app.services.pipeline.runner import run_pipeline
from app.workers.ingest import run_ingestion

# Configure root logger so all app.* loggers emit to console
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)-8s [%(name)s] %(message)s",
    datefmt="%H:%M:%S",
)
logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# Rate limiter
# ---------------------------------------------------------------------------
limiter = Limiter(key_func=get_remote_address)

# ---------------------------------------------------------------------------
# Application factory
# ---------------------------------------------------------------------------
app = FastAPI(
    title="GlowFeed API",
    version="0.1.0",
    description="Positive-news feed API for the GlowFeed mobile app.",
)

# Attach limiter to app state so slowapi can find it
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

# ---------------------------------------------------------------------------
# CORS — allow all origins during development
# ---------------------------------------------------------------------------
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ---------------------------------------------------------------------------
# Request logging middleware — logs every request + response time
# ---------------------------------------------------------------------------
@app.middleware("http")
async def log_requests(request: Request, call_next):
    start = time.time()
    method = request.method
    path = request.url.path
    query = str(request.url.query) if request.url.query else ""
    logger.info("→ %s %s%s", method, path, f"?{query}" if query else "")

    try:
        response = await call_next(request)
    except Exception:
        elapsed = (time.time() - start) * 1000
        logger.exception("✗ %s %s — unhandled exception (%.0fms)", method, path, elapsed)
        raise

    elapsed = (time.time() - start) * 1000
    logger.info("← %s %s — %d (%.0fms)", method, path, response.status_code, elapsed)
    return response


# ---------------------------------------------------------------------------
# Routers
# ---------------------------------------------------------------------------
app.include_router(auth.router)
app.include_router(feed.router)
app.include_router(stories.router)
app.include_router(emojis.router)
app.include_router(chat.router)


# ---------------------------------------------------------------------------
# Startup: run news ingestion on a recurring schedule
# ---------------------------------------------------------------------------
# How often to fetch new stories (in seconds). Default: every 4 hours.
_INGESTION_INTERVAL_SECONDS = 4 * 60 * 60


@app.on_event("startup")
async def _start_ingestion_scheduler():
    """Run ingestion immediately on startup, then repeat every 4 hours."""

    async def _ingestion_loop():
        while True:
            try:
                async with async_session_factory() as session:
                    count = await run_ingestion(session, settings)
                    logger.info("Scheduled ingestion complete: %d new stories", count)
            except Exception:
                logger.exception("Scheduled ingestion failed")

            # Run the scoring/summary pipeline on unprocessed stories.
            # Separate session so the ingestion commit is already visible.
            if settings.OPENAI_API_KEY:
                try:
                    openai_client = AsyncOpenAI(api_key=settings.OPENAI_API_KEY)
                    async with async_session_factory() as session:
                        stats = await run_pipeline(session, settings, openai_client)
                        logger.info("Scheduled pipeline: %s", stats.summary())

                    # Generate a shared global recap if new stories were published
                    if stats.published > 0:
                        try:
                            async with async_session_factory() as session:
                                await generate_global_recap(session, settings, openai_client)
                        except Exception:
                            logger.exception("Scheduled global recap generation failed")
                except Exception:
                    logger.exception("Scheduled pipeline failed")
            else:
                logger.warning("OPENAI_API_KEY not set — skipping pipeline")

            logger.info(
                "Next ingestion in %.1f hours",
                _INGESTION_INTERVAL_SECONDS / 3600,
            )
            await asyncio.sleep(_INGESTION_INTERVAL_SECONDS)

    asyncio.create_task(_ingestion_loop())


# ---------------------------------------------------------------------------
# Admin: manual ingestion trigger
# ---------------------------------------------------------------------------
@app.post("/admin/ingest", tags=["admin"])
async def trigger_ingestion():
    """Manually trigger news ingestion + pipeline (for dev/testing)."""
    logger.info("Manual ingestion triggered")
    async with async_session_factory() as session:
        count = await run_ingestion(session, settings)
    logger.info("Manual ingestion complete: %d new stories", count)

    # Run pipeline on newly ingested (and any previously unprocessed) stories.
    pipeline_summary = None
    recap_generated = False
    if settings.OPENAI_API_KEY:
        try:
            openai_client = AsyncOpenAI(api_key=settings.OPENAI_API_KEY)
            async with async_session_factory() as session:
                stats = await run_pipeline(session, settings, openai_client)
                pipeline_summary = stats.summary()
                logger.info("Manual pipeline: %s", pipeline_summary)

            # Generate global recap if new stories were published
            if stats.published > 0:
                try:
                    async with async_session_factory() as session:
                        recap_generated = await generate_global_recap(
                            session, settings, openai_client
                        )
                except Exception:
                    logger.exception("Manual global recap generation failed")
        except Exception:
            logger.exception("Manual pipeline failed")
            pipeline_summary = "pipeline failed"
    else:
        pipeline_summary = "skipped (no OPENAI_API_KEY)"

    return {
        "new_stories": count,
        "pipeline": pipeline_summary,
        "recap_generated": recap_generated,
    }


# ---------------------------------------------------------------------------
# Health check
# ---------------------------------------------------------------------------
@app.get("/health", tags=["system"])
async def health_check():
    """Simple health probe."""
    return {"status": "ok"}


# ---------------------------------------------------------------------------
# Global exception handler (catch-all for unexpected errors)
# ---------------------------------------------------------------------------
@app.exception_handler(Exception)
async def _unhandled_exception_handler(request: Request, exc: Exception):
    logger.exception(
        "Unhandled exception on %s %s: %s", request.method, request.url.path, exc
    )
    return JSONResponse(
        status_code=500,
        content={"detail": "Internal server error"},
    )
