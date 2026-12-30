"""Stage C -- Positivity Scoring and Categorisation.

Uses OpenAI gpt-4o-mini to evaluate how positive / uplifting a news article
is (0.0-1.0) and to assign a content category.

Stories that fall below the configurable ``POSITIVITY_SCORE_THRESHOLD`` are
kept in the database (for analytics) but excluded from the curated feed.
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
# System prompt -- instructs the model to return structured JSON.
# ---------------------------------------------------------------------------
_SYSTEM_PROMPT = (
    "Analyze this news article.  Rate its positivity on a scale of 0.0 to "
    "1.0 (0.0 = very negative, 1.0 = very positive/uplifting).  Also "
    "categorize it as one of: community, science, health, animals, education, "
    "climate_solutions, kindness, technology, arts, sports, other.  "
    'Respond as JSON: {"positivity": 0.85, "category": "science"}'
)


async def score_positivity(
    title: str,
    snippet: str | None,
    openai_client: AsyncOpenAI,
) -> tuple[float, str]:
    """Return ``(positivity_score, category)`` for the given article.

    Falls back to ``(0.5, "other")`` when the OpenAI call fails or the
    response cannot be parsed.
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

        # The model *should* return valid JSON, but sometimes wraps it in
        # markdown code fences.  Strip those if present.
        if raw.startswith("```"):
            raw = raw.strip("`").strip()
            if raw.startswith("json"):
                raw = raw[4:].strip()

        data = json.loads(raw)

        positivity = float(data.get("positivity", 0.5))
        positivity = max(0.0, min(1.0, positivity))

        category = str(data.get("category", "other")).lower().strip()
        if category not in VALID_CATEGORIES:
            category = "other"

        return positivity, category

    except (json.JSONDecodeError, ValueError, TypeError) as exc:
        logger.warning(
            "Failed to parse positivity response for '%s': %s — defaulting to (0.5, 'other')",
            title[:80],
            exc,
        )
        return 0.5, "other"
    except Exception as exc:
        logger.error(
            "OpenAI call failed during positivity scoring for '%s': %s",
            title[:80],
            exc,
        )
        return 0.5, "other"
