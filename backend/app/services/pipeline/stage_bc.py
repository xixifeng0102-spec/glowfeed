"""Stage B+C -- Combined Politics Intensity, Positivity Scoring, and Categorisation.

A single gpt-4o-mini call that returns all three values at once, halving the
number of API round-trips compared to running Stages B and C separately.

Returns ``(politics_intensity, positivity_score, category)`` as a tuple.
"""

from __future__ import annotations

import json
import logging

from openai import AsyncOpenAI

logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# Valid categories the model should pick from.
# ---------------------------------------------------------------------------
VALID_CATEGORIES: set[str] = {
    "community",
    "science",
    "health",
    "animals",
    "education",
    "climate_solutions",
    "kindness",
    "technology",
    "arts",
    "sports",
    "other",
}

# ---------------------------------------------------------------------------
# System prompt -- single call for politics, positivity, and category.
# ---------------------------------------------------------------------------
_SYSTEM_PROMPT = (
    "Analyze this news article and return three things:\n"
    "1) politics: Political intensity on a scale of 0.0 to 1.0 "
    "(0.0 = completely non-political, 1.0 = intensely political).\n"
    "2) positivity: How positive/uplifting the article is on a scale of 0.0 to 1.0 "
    "(0.0 = very negative, 1.0 = very positive/uplifting).\n"
    "3) category: One of: community, science, health, animals, education, "
    "climate_solutions, kindness, technology, arts, sports, other.\n"
    'Respond as JSON: {"politics": 0.05, "positivity": 0.85, "category": "science"}'
)


async def score_story(
    title: str,
    snippet: str | None,
    openai_client: AsyncOpenAI,
) -> tuple[float, float, str]:
    """Return ``(politics_intensity, positivity_score, category)``.

    Falls back to ``(0.5, 0.5, "other")`` when the response cannot be parsed.
    Re-raises on API/network errors so the pipeline runner can retry.
    """
    user_content = f"Title: {title}"
    if snippet:
        user_content += f"\nSnippet: {snippet}"

    try:
        response = await openai_client.chat.completions.create(
            model="gpt-4o-mini",
            messages=[
                {"role": "system", "content": _SYSTEM_PROMPT},
                {"role": "user", "content": user_content},
            ],
            temperature=0.0,
            max_tokens=80,
        )
        raw = response.choices[0].message.content.strip()

        # Strip optional markdown code fences.
        if raw.startswith("```"):
            raw = raw.strip("`").strip()
            if raw.startswith("json"):
                raw = raw[4:].strip()

        data = json.loads(raw)

        politics = float(data.get("politics", 0.5))
        politics = max(0.0, min(1.0, politics))

        positivity = float(data.get("positivity", 0.5))
        positivity = max(0.0, min(1.0, positivity))

        category = str(data.get("category", "other")).lower().strip()
        if category not in VALID_CATEGORIES:
            category = "other"

        return politics, positivity, category

    except (json.JSONDecodeError, ValueError, TypeError) as exc:
        logger.warning(
            "Failed to parse scoring response for '%s': %s — defaulting to (0.5, 0.5, 'other')",
            title[:80],
            exc,
        )
        return 0.5, 0.5, "other"
    except Exception as exc:
        logger.error(
            "OpenAI call failed during story scoring for '%s': %s",
            title[:80],
            exc,
        )
        raise
