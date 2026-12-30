"""Stage D -- Summary Generation.

Uses OpenAI gpt-4o (higher quality) to produce two versions of a short
summary for each story that passed all previous filtering stages:

1. **Plain** -- 2-3 clear, informative sentences.
2. **Funny** -- 2-3 sentences with a warm, witty tone.

Both summaries deliberately avoid mentioning politics or politicians.
"""

from __future__ import annotations

import json
import logging

from openai import AsyncOpenAI

logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# System prompt -- requests JSON with two keys.
# ---------------------------------------------------------------------------
_SYSTEM_PROMPT = (
    "Summarize this positive news article in two styles:\n"
    "1) Plain: 2-3 clear, informative sentences.\n"
    "2) Funny: 2-3 sentences with a warm, witty tone.\n"
    "Never mention politics or politicians.\n"
    'Respond as JSON: {"plain": "...", "funny": "..."}'
)


async def generate_summaries(
    title: str,
    content: str | None,
    openai_client: AsyncOpenAI,
) -> tuple[str, str]:
    """Return ``(summary_plain, summary_funny)`` for the given article.

    *content* is the raw snippet or extracted body text.  If unavailable the
    title alone is used as input (the model will still produce a reasonable
    summary in most cases).

    Falls back to ``(title, title)`` when the API call or parsing fails.
    """
    user_content = f"Title: {title}"
    if content:
        user_content += f"\nContent: {content}"

    try:
        response = await openai_client.chat.completions.create(
            model="gpt-4o",
            messages=[
                {"role": "system", "content": _SYSTEM_PROMPT},
                {"role": "user", "content": user_content},
            ],
            temperature=0.7,
            max_tokens=400,
        )
        raw = response.choices[0].message.content.strip()

        # Strip optional markdown code fences.
        if raw.startswith("```"):
            raw = raw.strip("`").strip()
            if raw.startswith("json"):
                raw = raw[4:].strip()

        data = json.loads(raw)

        summary_plain = str(data.get("plain", title)).strip()
        summary_funny = str(data.get("funny", title)).strip()

        return summary_plain, summary_funny

    except (json.JSONDecodeError, ValueError, TypeError) as exc:
        logger.warning(
            "Failed to parse summary response for '%s': %s — falling back to title",
            title[:80],
            exc,
        )
        return title, title
    except Exception as exc:
        logger.error(
            "OpenAI call failed during summary generation for '%s': %s",
            title[:80],
            exc,
        )
        # Re-raise so the pipeline runner can mark this as an error and
        # retry on the next run (summary_plain stays NULL).
        raise
