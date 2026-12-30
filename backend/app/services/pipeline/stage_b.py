"""Stage B -- Politics Intensity Scoring.

Uses OpenAI gpt-4o-mini to rate how politically charged a news article is on
a 0.0-to-1.0 scale.  Stories that exceed the configurable threshold
(``POLITICS_INTENSITY_THRESHOLD``) will be excluded from the curated feed,
even if they are not hard-blocked by Stage A.

This stage is deliberately cheap: gpt-4o-mini is fast and inexpensive,
making it suitable for scoring every ingested story.
"""

from __future__ import annotations

import logging

from openai import AsyncOpenAI

logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# System prompt -- instructs the model to return a bare decimal number.
# ---------------------------------------------------------------------------
_SYSTEM_PROMPT = (
    "Rate the political intensity of this news article on a scale of 0.0 to "
    "1.0.  0.0 = completely non-political, 1.0 = intensely political.  "
    "Respond with ONLY a decimal number."
)


async def score_politics_intensity(
    title: str,
    snippet: str | None,
    openai_client: AsyncOpenAI,
) -> float:
    """Return a politics-intensity score between 0.0 and 1.0.

    If the OpenAI call fails or the response cannot be parsed, the function
    returns a conservative default of **0.5** (mildly political) to avoid
    accidentally publishing highly-political content.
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
            max_tokens=10,
        )
        raw = response.choices[0].message.content.strip()
        score = float(raw)
        # Clamp to [0.0, 1.0] in case the model returns something outside.
        return max(0.0, min(1.0, score))
    except (ValueError, TypeError) as exc:
        logger.warning(
            "Failed to parse politics-intensity score for '%s': %s — defaulting to 0.5",
            title[:80],
            exc,
        )
        return 0.5
    except Exception as exc:
        logger.error(
            "OpenAI call failed during politics-intensity scoring for '%s': %s",
            title[:80],
            exc,
        )
        return 0.5
