"""Conversational chat service -- AI-powered story discussions.

Public API:
    ChatService  -- session management + LLM-backed messaging
    is_political_question(message)  -- keyword-based politics filter
"""

from app.services.chat.politics_filter import is_political_question  # noqa: F401
from app.services.chat.service import ChatService  # noqa: F401
