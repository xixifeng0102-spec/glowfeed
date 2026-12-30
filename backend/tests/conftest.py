"""Shared pytest fixtures for backend tests.

Uses mocks to avoid Postgres dependency — tests run fast anywhere.
"""

from __future__ import annotations

import uuid
from datetime import datetime, timedelta, timezone
from unittest.mock import AsyncMock, MagicMock

import pytest

from app.core.config import Settings


@pytest.fixture
def settings() -> MagicMock:
    """App settings with test-safe defaults."""
    s = MagicMock(spec=Settings)
    s.OPENAI_API_KEY = "test-key"
    s.POLITICS_INTENSITY_THRESHOLD = 0.20
    s.POSITIVITY_SCORE_THRESHOLD = 0.70
    return s


@pytest.fixture
def google_user() -> MagicMock:
    """A Google-authenticated user."""
    user = MagicMock()
    user.id = uuid.uuid4()
    user.auth_provider = "google"
    user.last_open_at = datetime.now(timezone.utc) - timedelta(hours=6)
    user.blocked_keywords = None
    user.topic_preferences = None
    return user


@pytest.fixture
def guest_user() -> MagicMock:
    """An anonymous guest user."""
    user = MagicMock()
    user.id = uuid.uuid4()
    user.auth_provider = "anonymous"
    user.last_open_at = None
    user.blocked_keywords = None
    user.topic_preferences = None
    return user


@pytest.fixture
def make_story():
    """Factory for creating mock Story objects with positive-news defaults."""

    def _make(
        *,
        title: str = "Good news story",
        positivity_score: float = 0.85,
        politics_intensity: float = 0.05,
        trump_related: bool = False,
        summary_plain: str | None = "A wonderful thing happened.",
        raw_snippet: str | None = None,
        category: str = "community",
        created_at: datetime | None = None,
    ) -> MagicMock:
        # Use spec=[] to prevent auto-attribute creation
        story = MagicMock(spec=[])
        story.id = uuid.uuid4()
        story.title = title
        story.positivity_score = positivity_score
        story.politics_intensity = politics_intensity
        story.trump_related = trump_related
        story.summary_plain = summary_plain
        story.raw_snippet = raw_snippet
        story.category = category
        story.created_at = created_at or datetime.now(timezone.utc)
        return story

    return _make


@pytest.fixture
def mock_openai_client():
    """Mock AsyncOpenAI client returning a canned recap."""
    client = AsyncMock()
    client.chat.completions.create.return_value = AsyncMock(
        choices=[
            AsyncMock(
                message=AsyncMock(
                    content="While you were away, wonderful things happened in the world."
                )
            )
        ]
    )
    return client


@pytest.fixture
def mock_db():
    """Mock async database session."""
    return AsyncMock()
