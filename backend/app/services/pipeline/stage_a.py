"""Stage A -- Trump / Political Hard Block.

This is the first stage of the filtering pipeline. It performs a fast,
keyword-based check against each story's title and snippet to immediately
eliminate content that contains hard-blocked political terms. Stories that
match are flagged ``trump_related = True`` and excluded from downstream
scoring, which saves OpenAI API costs.
"""

from __future__ import annotations

import logging
import re

logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# Blocklist -- case-insensitive keywords that cause an immediate rejection.
# Keep this list alphabetised within each section for maintainability.
# ---------------------------------------------------------------------------
BLOCKLIST_KEYWORDS: list[str] = [
    # Trump-specific
    "donald trump",
    "trump",
    "maga",
    "make america great again",
    "mar-a-lago",
    "mar a lago",
    "trumpism",
    # US parties / politicians
    "republican party",
    "republican",
    "democrat",
    "democratic party",
    "gop",
    "biden",
    "joe biden",
    "kamala harris",
    "desantis",
    "ron desantis",
    "mike pence",
    "pence",
    "pelosi",
    "nancy pelosi",
    "mcconnell",
    "mitch mcconnell",
    "aoc",
    "ocasio-cortez",
    # US political bodies
    "congress",
    "senate",
    "house of representatives",
    "capitol hill",
    "the white house",
    "supreme court",
    "scotus",
    # General highly-political terms
    "impeach",
    "impeachment",
    "insurrection",
    "january 6",
    "jan 6",
    "classified documents",
    "indictment",
    "electoral college",
    "partisan",
    "red state",
    "blue state",
]

# Pre-compile a single regex for speed.  Each keyword is escaped to avoid
# issues with regex-special characters (e.g. parentheses).  Word boundaries
# (``\b``) prevent false positives like "trumpeter" matching "trump".
_BLOCK_PATTERN: re.Pattern[str] = re.compile(
    r"\b(?:" + "|".join(re.escape(kw) for kw in BLOCKLIST_KEYWORDS) + r")\b",
    re.IGNORECASE,
)


def is_hard_blocked(
    title: str,
    snippet: str | None = None,
    content: str | None = None,
) -> bool:
    """Return ``True`` if the title, snippet, or content contains any blocklisted keyword.

    The check is case-insensitive and uses word-boundary matching to minimise
    false positives (e.g. "trumpeter" will NOT match "trump").
    """
    text = title
    if snippet:
        text = f"{text} {snippet}"
    if content:
        # Check first 2000 chars of content for performance.
        # Political references are typically near the top of an article;
        # Stage B (LLM) catches anything deeper.
        text = f"{text} {content[:2000]}"

    return bool(_BLOCK_PATTERN.search(text))


def mark_trump_related(
    title: str,
    snippet: str | None = None,
    content: str | None = None,
) -> bool:
    """Narrower Trump-focused check.

    This is a subset of the full blocklist, aimed specifically at Trump and
    closely related terms.  Use this when you want to flag a story as
    ``trump_related`` without applying the broader political block.
    """
    trump_terms: list[str] = [
        "trump",
        "donald trump",
        "maga",
        "make america great again",
        "mar-a-lago",
        "mar a lago",
        "trumpism",
    ]
    pattern = re.compile(
        r"\b(?:" + "|".join(re.escape(t) for t in trump_terms) + r")\b",
        re.IGNORECASE,
    )
    text = title
    if snippet:
        text = f"{text} {snippet}"
    if content:
        text = f"{text} {content[:2000]}"

    return bool(pattern.search(text))
