"""Tests for the recap generator — highlight selection and LLM call."""

from __future__ import annotations

import pytest

from app.services.recap.generator import _select_highlights, generate_recap


class TestSelectHighlights:
    """Tests for the _select_highlights helper."""

    def test_returns_empty_when_no_stories(self, google_user):
        result = _select_highlights(google_user, [])
        assert result == []

    def test_selects_up_to_six_highlights(self, google_user, make_story):
        stories = [make_story(title=f"Story {i}") for i in range(10)]
        result = _select_highlights(google_user, stories)
        assert len(result) <= 6

    def test_filters_blocked_keywords(self, google_user, make_story):
        google_user.blocked_keywords = ["trump", "politics"]
        stories = [
            make_story(title="Trump wins award"),
            make_story(title="Cat rescued from tree"),
            make_story(title="Politics update today"),
        ]
        result = _select_highlights(google_user, stories)
        titles = [s.title for s in result]
        assert "Cat rescued from tree" in titles
        assert "Trump wins award" not in titles
        assert "Politics update today" not in titles

    def test_diversifies_categories(self, google_user, make_story):
        # With multiple categories, each should get at most 2 picks
        stories = [
            make_story(title=f"Science {i}", category="science") for i in range(4)
        ] + [
            make_story(title=f"Health {i}", category="health") for i in range(4)
        ]
        result = _select_highlights(google_user, stories)
        science_count = sum(1 for s in result if s.category == "science")
        health_count = sum(1 for s in result if s.category == "health")
        assert science_count <= 2
        assert health_count <= 2

    def test_boosts_preferred_topics(self, google_user, make_story):
        google_user.topic_preferences = {"animals": 0.5}
        stories = [
            make_story(title="Animal rescue", category="animals", positivity_score=0.70),
            make_story(title="Science win", category="science", positivity_score=0.80),
        ]
        result = _select_highlights(google_user, stories)
        # Animal story gets 0.70 + 0.50 = 1.20, science gets 0.80
        # Animals should be picked first
        assert result[0].title == "Animal rescue"

    def test_returns_empty_when_all_blocked(self, google_user, make_story):
        google_user.blocked_keywords = ["news"]
        stories = [make_story(title="Good news today")]
        result = _select_highlights(google_user, stories)
        assert result == []


class TestGenerateRecap:
    """Tests for the generate_recap function (LLM call)."""

    @pytest.mark.asyncio
    async def test_returns_recap_with_text_and_ids(
        self, google_user, make_story, mock_openai_client
    ):
        stories = [make_story() for _ in range(3)]
        result = await generate_recap(google_user, stories, mock_openai_client)

        assert result is not None
        assert "recap_text" in result
        assert "highlight_story_ids" in result
        assert isinstance(result["recap_text"], str)
        assert len(result["recap_text"]) > 0
        assert len(result["highlight_story_ids"]) > 0

    @pytest.mark.asyncio
    async def test_calls_openai_with_correct_model(
        self, google_user, make_story, mock_openai_client
    ):
        stories = [make_story()]
        await generate_recap(google_user, stories, mock_openai_client)

        mock_openai_client.chat.completions.create.assert_called_once()
        call_kwargs = mock_openai_client.chat.completions.create.call_args.kwargs
        assert call_kwargs["model"] == "gpt-4o"
        assert call_kwargs["temperature"] == 0.8

    @pytest.mark.asyncio
    async def test_returns_none_when_no_stories(
        self, google_user, mock_openai_client
    ):
        result = await generate_recap(google_user, [], mock_openai_client)
        assert result is None

    @pytest.mark.asyncio
    async def test_returns_none_on_openai_error(
        self, google_user, make_story, mock_openai_client
    ):
        mock_openai_client.chat.completions.create.side_effect = Exception("API down")
        stories = [make_story()]
        result = await generate_recap(google_user, stories, mock_openai_client)
        assert result is None

    @pytest.mark.asyncio
    async def test_highlight_ids_are_string_uuids(
        self, google_user, make_story, mock_openai_client
    ):
        stories = [make_story() for _ in range(3)]
        result = await generate_recap(google_user, stories, mock_openai_client)
        for sid in result["highlight_story_ids"]:
            assert isinstance(sid, str)
            # Should be a valid UUID string
            assert len(sid) == 36
