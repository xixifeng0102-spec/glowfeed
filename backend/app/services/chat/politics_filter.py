"""Chat Politics Filter.

Provides an expanded keyword blocklist for the chat service.  When a user
asks a political or Trump-related question the chat assistant should politely
redirect the conversation back to positive news stories.

This module is intentionally separate from Stage A's blocklist because the
chat context requires a broader, more conversational set of terms (e.g.
"election", "policy", "government") that would be too aggressive for the
ingestion pipeline.
"""

from __future__ import annotations

import re

# ---------------------------------------------------------------------------
# Expanded political keyword list for conversational context.
# ---------------------------------------------------------------------------
POLITICAL_KEYWORDS: list[str] = [
    # Trump-specific
    "trump",
    "donald trump",
    "maga",
    "make america great again",
    "mar-a-lago",
    "trumpism",
    # US politicians (current + recent)
    "biden",
    "joe biden",
    "kamala harris",
    "desantis",
    "ron desantis",
    "pence",
    "mike pence",
    "pelosi",
    "nancy pelosi",
    "mcconnell",
    "mitch mcconnell",
    "aoc",
    "ocasio-cortez",
    "obama",
    "hillary clinton",
    # Parties
    "republican",
    "democrat",
    "gop",
    "libertarian party",
    "green party",
    # Political bodies / concepts
    "congress",
    "senate",
    "house of representatives",
    "capitol hill",
    "white house",
    "supreme court",
    "scotus",
    "electoral college",
    "executive order",
    # Broader political terms
    "election",
    "ballot",
    "voter fraud",
    "gerrymander",
    "impeach",
    "impeachment",
    "indictment",
    "insurrection",
    "january 6",
    "jan 6",
    "classified documents",
    "partisan",
    "left wing",
    "left-wing",
    "right wing",
    "right-wing",
    "conservative",
    "liberal",
    "progressive",
    "red state",
    "blue state",
    "swing state",
    "political party",
    "government shutdown",
    "filibuster",
    "lobbyist",
    "lobbying",
    "legislation",
    "policy debate",
    "gun control",
    "abortion",
    "roe v wade",
    "immigration ban",
    "border wall",
    "deficit",
    "national debt",
    "gerrymandering",
    "voter suppression",
]

# Pre-compiled regex for fast matching.
_POLITICS_PATTERN: re.Pattern[str] = re.compile(
    r"\b(?:" + "|".join(re.escape(kw) for kw in POLITICAL_KEYWORDS) + r")\b",
    re.IGNORECASE,
)


def is_political_question(message: str) -> bool:
    """Return ``True`` if *message* contains political keywords.

    Uses word-boundary matching to minimise false positives (e.g. "pelican"
    won't match "pelosi").
    """
    return bool(_POLITICS_PATTERN.search(message))
