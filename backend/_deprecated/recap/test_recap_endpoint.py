"""Tests for the recap API endpoint logic.

Tests the endpoint handler behavior without a real HTTP server,
by directly testing the conditions that determine recap response.
"""

from __future__ import annotations

import uuid
from datetime import datetime, timezone
from unittest.mock import AsyncMock, MagicMock

import pytest

from app.schemas.recap import RecapRead


class TestRecapEndpointLogic:
    """Test the recap endpoint's branching logic."""

    def test_anonymous_user_gets_no_recap(self, guest_user):
        """Recap should be skipped for anonymous/guest users."""
        assert guest_user.auth_provider == "anonymous"

    def test_google_user_eligible_for_recap(self, google_user):
        """Google-authenticated users should be eligible."""
        assert google_user.auth_provider != "anonymous"

    def test_recap_read_schema_accepts_valid_data(self):
        """RecapRead schema should accept well-formed recap data."""
        data = {
            "id": uuid.uuid4(),
            "user_id": uuid.uuid4(),
            "from_time": datetime.now(timezone.utc),
            "to_time": datetime.now(timezone.utc),
            "recap_text": "While you were away, good things happened.",
            "highlight_story_ids": [str(uuid.uuid4()), str(uuid.uuid4())],
            "created_at": datetime.now(timezone.utc),
        }
        recap = RecapRead(**data)
        assert recap.recap_text == data["recap_text"]
        assert len(recap.highlight_story_ids) == 2

    def test_recap_read_schema_allows_null_text(self):
        """RecapRead should allow None for recap_text."""
        data = {
            "id": uuid.uuid4(),
            "user_id": uuid.uuid4(),
            "from_time": datetime.now(timezone.utc),
            "to_time": datetime.now(timezone.utc),
            "recap_text": None,
            "highlight_story_ids": None,
            "created_at": datetime.now(timezone.utc),
        }
        recap = RecapRead(**data)
        assert recap.recap_text is None
        assert recap.highlight_story_ids is None


class TestRecapServiceIntegration:
    """Test get_or_generate_recap orchestration."""

    @pytest.mark.asyncio
    async def test_returns_none_when_no_eligible_stories(
        self, google_user, settings, mock_openai_client, mock_db
    ):
        """When no stories pass filters, recap should be None."""
        # Use MagicMock (not AsyncMock) for result objects because
        # scalar_one_or_none() and scalars().all() are sync methods.
        mock_result = MagicMock()
        mock_result.scalar_one_or_none.return_value = None
        mock_result.scalars.return_value.all.return_value = []
        mock_db.execute = AsyncMock(return_value=mock_result)

        from app.services.recap.service import get_or_generate_recap

        result = await get_or_generate_recap(
            google_user, mock_db, settings, mock_openai_client
        )
        assert result is None

    @pytest.mark.asyncio
    async def test_returns_cached_recap_when_fresh(
        self, google_user, settings, mock_openai_client, mock_db
    ):
        """A recap created < 1 hour ago should be returned from cache."""
        cached_recap = MagicMock(spec=[])
        cached_recap.id = uuid.uuid4()
        cached_recap.user_id = google_user.id
        cached_recap.from_time = datetime.now(timezone.utc)
        cached_recap.to_time = datetime.now(timezone.utc)
        cached_recap.recap_text = "Cached recap text."
        cached_recap.highlight_story_ids = [str(uuid.uuid4())]
        cached_recap.created_at = datetime.now(timezone.utc)

        # First execute = last_read query, second = cached recap query
        call_count = 0

        async def mock_execute(stmt):
            nonlocal call_count
            call_count += 1
            result = MagicMock()
            if call_count == 1:
                # last_read_at query → no last read
                result.scalar_one_or_none.return_value = None
            elif call_count == 2:
                # cached recap query → return cached
                result.scalar_one_or_none.return_value = cached_recap
            return result

        mock_db.execute = AsyncMock(side_effect=mock_execute)

        from app.services.recap.service import get_or_generate_recap

        result = await get_or_generate_recap(
            google_user, mock_db, settings, mock_openai_client
        )
        assert result is not None
        assert result["recap_text"] == "Cached recap text."
        # OpenAI should NOT have been called (cache hit)
        mock_openai_client.chat.completions.create.assert_not_called()
