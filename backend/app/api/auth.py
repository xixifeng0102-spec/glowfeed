"""Auth and user-profile endpoints."""

from __future__ import annotations

import logging
from datetime import datetime, timezone

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user, get_db
from app.models.user import User
from app.schemas.user import PreferencesUpdate, UserRead

logger = logging.getLogger(__name__)
router = APIRouter(tags=["auth"])


# ── GET /me ───────────────────────────────────────────────────────────────────
@router.get("/me", response_model=UserRead)
async def get_me(current_user: User = Depends(get_current_user)):
    """Return the currently-authenticated user profile."""
    logger.info("GET /me — user=%s", current_user.id)
    return current_user


# ── PATCH /me/preferences ─────────────────────────────────────────────────────
@router.patch("/me/preferences", response_model=UserRead)
async def update_preferences(
    body: PreferencesUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Update user preferences (topic_preferences, blocked_keywords, settings)."""
    logger.info("PATCH /me/preferences — user=%s body=%s", current_user.id, body.model_dump(exclude_none=True))
    if body.topic_preferences is not None:
        current_user.topic_preferences = body.topic_preferences
    if body.blocked_keywords is not None:
        current_user.blocked_keywords = body.blocked_keywords
    if body.settings is not None:
        current_user.settings = body.settings

    db.add(current_user)
    await db.flush()
    logger.info("Preferences updated for user=%s", current_user.id)
    return current_user


# ── POST /me/open ─────────────────────────────────────────────────────────────
@router.post("/me/open", response_model=UserRead)
async def record_app_open(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Touch ``last_open_at`` to track when the user last opened the app."""
    logger.info("POST /me/open — user=%s", current_user.id)
    current_user.last_open_at = datetime.now(timezone.utc)
    db.add(current_user)
    await db.flush()
    return current_user
