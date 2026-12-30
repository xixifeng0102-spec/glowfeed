"""Recap endpoint — generates or returns cached recap for the user."""

from __future__ import annotations

import logging

from fastapi import APIRouter, Depends
from openai import AsyncOpenAI
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user, get_db
from app.core.config import settings
from app.models.user import User
from app.schemas.recap import RecapRead
from app.services.recap import get_or_generate_recap

logger = logging.getLogger(__name__)
router = APIRouter(tags=["recap"])


@router.get("/recap", response_model=RecapRead | None)
async def get_recap(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Return a recap for the user, generating one via LLM if needed."""
    logger.info("GET /recap — user=%s", current_user.id)

    # No recap for anonymous/guest users — saves LLM cost
    if current_user.auth_provider == "anonymous":
        logger.info("GET /recap — skipping for anonymous user=%s", current_user.id)
        return None

    # Need an OpenAI API key to generate recaps
    if not settings.OPENAI_API_KEY:
        logger.warning("GET /recap — OPENAI_API_KEY not set, returning None")
        return None

    openai_client = AsyncOpenAI(api_key=settings.OPENAI_API_KEY)
    result = await get_or_generate_recap(current_user, db, settings, openai_client)

    if result is None:
        logger.info("GET /recap — no recap available for user=%s", current_user.id)
        return None

    logger.info("GET /recap — returning recap for user=%s", current_user.id)
    return result
