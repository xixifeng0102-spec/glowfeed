"""Recap generation service.

Public API:
    generate_recap(user, stories, openai_client)  -- LLM-powered recap
    get_or_generate_recap(user, db, settings, openai_client)  -- cached wrapper
"""

from app.services.recap.generator import generate_recap  # noqa: F401
from app.services.recap.service import get_or_generate_recap  # noqa: F401
