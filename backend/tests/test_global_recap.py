"""Tests for the global recap generator.

Validates that generate_global_recap():
- Fetches the newest eligible stories from the DB
- Calls OpenAI with the correct prompt
- Deletes old global recaps and inserts a new one
- Handles edge cases (no stories, OpenAI failure)
"""

from __future__ import annotations

import uuid
from datetime import datetime, timezone
from unittest.mock import AsyncMock, MagicMock, call, patch

import pytest

from app.services.pipeline.recap import (
    RECAP_STORY_COUNT,
    SYSTEM_PROMPT,
    _call_openai,
    _fetch_newest_stories,
    generate_global_recap,
)


# ---------------------------------------------------------------------------
# _fetch_newest_stories
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_fetch_newest_stories_returns_stories(mock_db, settings):
    """Should execute a query and return story objects."""
    fake_stories = [MagicMock() for _ in range(5)]

    # Mock the DB execute chain: result.scalars().all()
    mock_result = MagicMock()
    mock_result.scalars.return_value.all.return_value = fake_stories
    mock_db.execute = AsyncMock(return_value=mock_result)

    stories = await _fetch_newest_stories(mock_db, settings)

    assert len(stories) == 5
    mock_db.execute.assert_called_once()


@pytest.mark.asyncio
async def test_fetch_newest_stories_empty(mock_db, settings):
    """Should return empty list when no eligible stories exist."""
    mock_result = MagicMock()
    mock_result.scalars.return_value.all.return_value = []
    mock_db.execute = AsyncMock(return_value=mock_result)

    stories = await _fetch_newest_stories(mock_db, settings)

    assert stories == []


# ---------------------------------------------------------------------------
# _call_openai
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_call_openai_returns_text(mock_openai_client, make_story):
    """Should call OpenAI and return the generated recap text."""
    stories = [make_story(title=f"Story {i}") for i in range(3)]

    result = await _call_openai(mock_openai_client, stories)

    assert result is not None
    assert "wonderful things happened" in result
    mock_openai_client.chat.completions.create.assert_called_once()

    # Verify the model and prompt structure
    call_kwargs = mock_openai_client.chat.completions.create.call_args
    assert call_kwargs.kwargs["model"] == "gpt-4o"
    assert call_kwargs.kwargs["max_tokens"] == 200
    messages = call_kwargs.kwargs["messages"]
    assert messages[0]["role"] == "system"
    assert messages[0]["content"] == SYSTEM_PROMPT
    assert messages[1]["role"] == "user"
    assert "Story 0" in messages[1]["content"]


@pytest.mark.asyncio
async def test_call_openai_handles_exception(make_story):
    """Should return None when OpenAI raises an exception."""
    client = AsyncMock()
    client.chat.completions.create.side_effect = Exception("API error")

    stories = [make_story()]
    result = await _call_openai(client, stories)

    assert result is None


# ---------------------------------------------------------------------------
# generate_global_recap (integration)
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_generate_global_recap_success(settings, make_story, mock_openai_client):
    """Should fetch stories, call OpenAI, delete old recaps, and insert new one."""
    fake_stories = [make_story(title=f"Story {i}") for i in range(5)]
    for s in fake_stories:
        s.created_at = datetime.now(timezone.utc)

    mock_db = AsyncMock()

    # Mock _fetch_newest_stories via the DB execute chain
    mock_result = MagicMock()
    mock_result.scalars.return_value.all.return_value = fake_stories
    mock_db.execute = AsyncMock(return_value=mock_result)

    result = await generate_global_recap(mock_db, settings, mock_openai_client)

    assert result is True
    # Should have called execute twice: once for fetch, once for delete
    assert mock_db.execute.call_count == 2
    # Should have added a new recap
    mock_db.add.assert_called_once()
    # Should have committed
    mock_db.commit.assert_called_once()

    # Verify the recap object was created correctly
    added_recap = mock_db.add.call_args[0][0]
    assert added_recap.user_id is None
    assert added_recap.recap_text is not None
    assert len(added_recap.highlight_story_ids) == 5


@pytest.mark.asyncio
async def test_generate_global_recap_no_stories(settings, mock_openai_client):
    """Should return False when no eligible stories are found."""
    mock_db = AsyncMock()

    mock_result = MagicMock()
    mock_result.scalars.return_value.all.return_value = []
    mock_db.execute = AsyncMock(return_value=mock_result)

    result = await generate_global_recap(mock_db, settings, mock_openai_client)

    assert result is False
    mock_db.add.assert_not_called()
    mock_db.commit.assert_not_called()
    # OpenAI should not have been called
    mock_openai_client.chat.completions.create.assert_not_called()


@pytest.mark.asyncio
async def test_generate_global_recap_openai_failure(settings, make_story):
    """Should return False when OpenAI fails to generate text."""
    fake_stories = [make_story(title=f"Story {i}") for i in range(3)]
    for s in fake_stories:
        s.created_at = datetime.now(timezone.utc)

    mock_db = AsyncMock()
    mock_result = MagicMock()
    mock_result.scalars.return_value.all.return_value = fake_stories
    mock_db.execute = AsyncMock(return_value=mock_result)

    # OpenAI client that fails
    bad_client = AsyncMock()
    bad_client.chat.completions.create.side_effect = Exception("API down")

    result = await generate_global_recap(mock_db, settings, bad_client)

    assert result is False
    mock_db.add.assert_not_called()
    mock_db.commit.assert_not_called()


@pytest.mark.asyncio
async def test_generate_global_recap_sets_null_user_id(settings, make_story, mock_openai_client):
    """The inserted recap must have user_id=None (global recap)."""
    fake_stories = [make_story()]
    fake_stories[0].created_at = datetime.now(timezone.utc)

    mock_db = AsyncMock()
    mock_result = MagicMock()
    mock_result.scalars.return_value.all.return_value = fake_stories
    mock_db.execute = AsyncMock(return_value=mock_result)

    await generate_global_recap(mock_db, settings, mock_openai_client)

    added_recap = mock_db.add.call_args[0][0]
    assert added_recap.user_id is None


@pytest.mark.asyncio
async def test_generate_global_recap_stores_story_ids(settings, make_story, mock_openai_client):
    """The highlight_story_ids should contain the IDs of the fetched stories."""
    fake_stories = [make_story(title=f"Story {i}") for i in range(3)]
    expected_ids = []
    for s in fake_stories:
        s.id = uuid.uuid4()
        s.created_at = datetime.now(timezone.utc)
        expected_ids.append(str(s.id))

    mock_db = AsyncMock()
    mock_result = MagicMock()
    mock_result.scalars.return_value.all.return_value = fake_stories
    mock_db.execute = AsyncMock(return_value=mock_result)

    await generate_global_recap(mock_db, settings, mock_openai_client)

    added_recap = mock_db.add.call_args[0][0]
    assert added_recap.highlight_story_ids == expected_ids
