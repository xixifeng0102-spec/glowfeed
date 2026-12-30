"""Recap Generator.

Selects highlight stories from a time window and uses gpt-4o to compose a
warm, witty daily recap for the user.

The selection algorithm:
    1. Exclude stories matching the user's blocked keywords.
    2. Boost stories whose category matches the user's topic preferences.
    3. Sort by effective score (positivity + preference boost).
    4. Diversify categories so the recap feels varied.
    5. Pick 3-6 highlights.
"""

from __future__ import annotations

import logging
import uuid
from collections import defaultdict
from typing import Any

from openai import AsyncOpenAI

from app.models.story import Story
from app.models.user import User

logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# LLM prompt for recap narration
# ---------------------------------------------------------------------------
_SYSTEM_PROMPT = (
    "You are GlowFeed's catch-up narrator. You are warm, upbeat, and "
    "witty -- like a friend sharing good news over coffee. Start with "
    "\"While you were away...\" and summarise the highlights in 3-6 "
    "sentences. Never mention politics, politicians, Trump, or anything "
    "controversial. Be specific about the stories. End with something "
    "encouraging."
)

# How many highlight stories to include in the recap.
MIN_HIGHLIGHTS = 3
MAX_HIGHLIGHTS = 6


def _select_highlights(
    user: User,
    stories: list[Story],
) -> list[Story]:
    """Pick 3-6 diverse, high-positivity stories, respecting user prefs.

    Returns the selected stories in descending order of effective score.
    """
    if not stories:
        return []

    # 1. Exclude stories matching user's blocked keywords.
    blocked_kws: list[str] = [
        kw.lower() for kw in (user.blocked_keywords or [])
    ]
    filtered: list[Story] = []
    for s in stories:
        text = (s.title + " " + (s.raw_snippet or "")).lower()
        if any(kw in text for kw in blocked_kws):
            continue
        filtered.append(s)

    if not filtered:
        return []

    # 2. Compute effective score = positivity + topic preference boost.
    topic_prefs: dict[str, float] = user.topic_preferences or {}
    scored: list[tuple[float, Story]] = []
    for s in filtered:
        boost = topic_prefs.get(s.category or "", 0.0) if topic_prefs else 0.0
        effective = s.positivity_score + float(boost)
        scored.append((effective, s))

    # Sort descending by effective score.
    scored.sort(key=lambda t: t[0], reverse=True)

    # 3. Diversify categories: pick at most 2 per category.
    cat_counts: dict[str | None, int] = defaultdict(int)
    highlights: list[Story] = []
    for _score, story in scored:
        cat = story.category
        if cat_counts[cat] >= 2:
            continue
        highlights.append(story)
        cat_counts[cat] += 1
        if len(highlights) >= MAX_HIGHLIGHTS:
            break

    # If we under-filled due to diversity constraints, backfill.
    if len(highlights) < MIN_HIGHLIGHTS:
        remaining = [s for _, s in scored if s not in highlights]
        for s in remaining:
            highlights.append(s)
            if len(highlights) >= MIN_HIGHLIGHTS:
                break

    return highlights[:MAX_HIGHLIGHTS]


async def generate_recap(
    user: User,
    stories: list[Story],
    openai_client: AsyncOpenAI,
) -> dict[str, Any] | None:
    """Generate a warm, witty recap of the provided stories.

    Parameters
    ----------
    user:
        The user for whom the recap is being generated (used for preferences).
    stories:
        Pre-filtered list of curated stories from the time window.
    openai_client:
        Async OpenAI client.

    Returns
    -------
    dict | None
        ``{"recap_text": "...", "highlight_story_ids": [...]}`` or ``None``
        if there are not enough stories to recap.
    """
    highlights = _select_highlights(user, stories)
    if len(highlights) < 1:
        logger.info("Not enough highlights for a recap (got %d)", len(highlights))
        return None

    # Build the user prompt with story details.
    story_lines: list[str] = []
    for i, s in enumerate(highlights, 1):
        summary = s.summary_plain or s.raw_snippet or s.title
        category_label = (s.category or "general").replace("_", " ").title()
        story_lines.append(
            f"{i}. [{category_label}] {s.title}\n   Summary: {summary}"
        )

    user_prompt = (
        "Here are the highlight stories since the user was last here:\n\n"
        + "\n\n".join(story_lines)
        + "\n\nWrite the recap."
    )

    try:
        response = await openai_client.chat.completions.create(
            model="gpt-4o",
            messages=[
                {"role": "system", "content": _SYSTEM_PROMPT},
                {"role": "user", "content": user_prompt},
            ],
            temperature=0.8,
            max_tokens=500,
        )
        recap_text = response.choices[0].message.content.strip()
    except Exception as exc:
        logger.error("OpenAI call failed during recap generation: %s", exc)
        return None

    highlight_ids: list[str] = [str(s.id) for s in highlights]

    return {
        "recap_text": recap_text,
        "highlight_story_ids": highlight_ids,
    }
