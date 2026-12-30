"""Chat Service.

Manages conversational sessions where users can discuss the curated
positive-news stories with an AI assistant.

Key behaviours:
    - The assistant ONLY discusses stories from the GlowFeed feed.
    - Political / Trump questions are politely redirected.
    - Responses are short, witty, and grounded in actual story content.
    - All messages are persisted to ``chat_messages`` for future RAG.

Sessions are stored in-memory (dict of session_id -> message history).
A future iteration will migrate to Redis / DB for session state.
"""

from __future__ import annotations

import logging
import uuid
from datetime import datetime, timezone
from typing import Any

from openai import AsyncOpenAI
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import Settings
from app.models.chat_message import ChatMessage
from app.models.story import Story
from app.services.chat.politics_filter import is_political_question

logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# Constants
# ---------------------------------------------------------------------------

# Maximum number of conversation turns (user + assistant messages) retained
# in context per session.  Older messages are trimmed to control token usage.
MAX_CONTEXT_MESSAGES: int = 10

# The redirect message when the user asks about politics.
_POLITICS_REDIRECT = (
    "I'd love to chat about the amazing positive stories we have today "
    "instead! Is there a particular feel-good topic you're curious about?"
)

# System prompt — witty texting-buddy tone, adapts length to question.
_SYSTEM_PROMPT_TEMPLATE = (
    "You are GlowFeed's news buddy. Reply like you're texting a friend — "
    "short, witty, almost headline-style. Keep it to 1-3 sentences unless "
    "the question genuinely needs more detail. Never write essays. Be warm "
    "and a little funny.\n"
    "You ONLY discuss stories from the GlowFeed curated feed — positive, "
    "uplifting stories. If asked about politics, Trump, or controversial "
    "topics, politely redirect: 'I'd love to chat about the amazing positive "
    "stories we have today instead!'\n\n"
    "--- AVAILABLE STORIES ---\n{stories_context}"
)

# Embedding model for RAG-ready vector storage.
_EMBEDDING_MODEL = "text-embedding-3-small"


class ChatService:
    """In-memory chat service backed by OpenAI with DB persistence."""

    def __init__(
        self,
        openai_client: AsyncOpenAI,
        db: AsyncSession,
        settings: Settings | None = None,
    ) -> None:
        self._openai = openai_client
        self._db = db
        self._settings = settings
        # session_id -> {"user_id": ..., "story_id": ..., "messages": [...], "context": "..."}
        self._sessions: dict[str, dict[str, Any]] = {}

    # ------------------------------------------------------------------
    # Session management
    # ------------------------------------------------------------------

    async def create_session(
        self,
        user_id: str | uuid.UUID,
        story_id: str | uuid.UUID | None = None,
    ) -> str:
        """Create a new chat session and preload story context.

        Parameters
        ----------
        user_id:
            The authenticated user's ID.
        story_id:
            Optional specific story to discuss.

        Returns
        -------
        str
            The new session ID.
        """
        session_id = str(uuid.uuid4())
        stories_context = await self._build_stories_context(story_id)

        self._sessions[session_id] = {
            "user_id": str(user_id),
            "story_id": str(story_id) if story_id else None,
            "messages": [],
            "context": stories_context,
            "created_at": datetime.now(timezone.utc),
        }

        logger.debug("Chat session created: %s (user=%s)", session_id, user_id)
        return session_id

    # ------------------------------------------------------------------
    # Message handling
    # ------------------------------------------------------------------

    async def send_message(
        self,
        session_id: str,
        user_message: str,
    ) -> str:
        """Process a user message and return the assistant's reply.

        Both messages are persisted to ``chat_messages`` for RAG.

        Parameters
        ----------
        session_id:
            An existing session ID.
        user_message:
            The text the user sent.

        Returns
        -------
        str
            The assistant's response text.

        Raises
        ------
        KeyError
            If *session_id* does not exist.
        """
        session = self._sessions.get(session_id)
        if session is None:
            raise KeyError(f"Chat session not found: {session_id}")

        user_id = session["user_id"]
        sid = uuid.UUID(session_id)

        # ── Political question short-circuit ──────────────────────────────
        if is_political_question(user_message):
            logger.debug("Political question detected in session %s", session_id)
            self._append_message(session, "user", user_message)
            self._append_message(session, "assistant", _POLITICS_REDIRECT)
            await self._persist_exchange(user_id, sid, user_message, _POLITICS_REDIRECT)
            return _POLITICS_REDIRECT

        # ── Build LLM messages ───────────────────────────────────────────
        self._append_message(session, "user", user_message)

        system_prompt = _SYSTEM_PROMPT_TEMPLATE.format(
            stories_context=session["context"]
        )
        llm_messages: list[dict[str, str]] = [
            {"role": "system", "content": system_prompt},
        ]
        # Include only the last MAX_CONTEXT_MESSAGES turns.
        recent = session["messages"][-MAX_CONTEXT_MESSAGES:]
        llm_messages.extend(recent)

        try:
            response = await self._openai.chat.completions.create(
                model="gpt-4o",
                messages=llm_messages,  # type: ignore[arg-type]
                temperature=0.7,
                max_tokens=200,
            )
            assistant_text = response.choices[0].message.content.strip()
        except Exception as exc:
            logger.error(
                "OpenAI chat call failed (session %s): %s", session_id, exc
            )
            assistant_text = (
                "I'm having a bit of trouble right now, but I'm sure there's "
                "great news to talk about! Try asking me again in a moment."
            )

        self._append_message(session, "assistant", assistant_text)

        # Persist both messages to DB (non-blocking on embedding failure).
        await self._persist_exchange(user_id, sid, user_message, assistant_text)

        return assistant_text

    # ------------------------------------------------------------------
    # DB persistence
    # ------------------------------------------------------------------

    async def _persist_exchange(
        self,
        user_id: str | uuid.UUID,
        session_id: uuid.UUID,
        user_message: str,
        assistant_message: str,
    ) -> None:
        """Save user + assistant messages to chat_messages table.

        The assistant row gets an embedding of the concatenated Q+A pair
        for future RAG retrieval.
        """
        uid = uuid.UUID(str(user_id))
        now = datetime.now(timezone.utc)

        # User message row (no embedding).
        user_row = ChatMessage(
            user_id=uid,
            session_id=session_id,
            role="user",
            content=user_message,
            created_at=now,
        )

        # Generate embedding for the Q+A pair.
        pair_text = f"Q: {user_message}\nA: {assistant_message}"
        embedding = await self._generate_embedding(pair_text)

        # Assistant message row (with embedding).
        assistant_row = ChatMessage(
            user_id=uid,
            session_id=session_id,
            role="assistant",
            content=assistant_message,
            embedding=embedding,
            created_at=now,
        )

        self._db.add(user_row)
        self._db.add(assistant_row)

        try:
            await self._db.flush()
            logger.debug("Persisted chat exchange to DB (session=%s)", session_id)
        except Exception:
            logger.exception("Failed to persist chat messages (session=%s)", session_id)

    async def _generate_embedding(self, text: str) -> list[float] | None:
        """Generate an embedding vector via OpenAI. Returns None on error."""
        try:
            response = await self._openai.embeddings.create(
                model=_EMBEDDING_MODEL,
                input=text,
            )
            return response.data[0].embedding
        except Exception:
            logger.exception("Embedding generation failed")
            return None

    # ------------------------------------------------------------------
    # Internal helpers
    # ------------------------------------------------------------------

    def _append_message(
        self,
        session: dict[str, Any],
        role: str,
        content: str,
    ) -> None:
        """Add a message to the session history, trimming if over limit."""
        session["messages"].append({"role": role, "content": content})
        # Trim to keep memory bounded.
        if len(session["messages"]) > MAX_CONTEXT_MESSAGES * 2:
            session["messages"] = session["messages"][-MAX_CONTEXT_MESSAGES:]

    async def _build_stories_context(
        self,
        story_id: str | uuid.UUID | None = None,
    ) -> str:
        """Build a text block of recent curated stories for the system prompt.

        If *story_id* is provided, that specific story is placed first.
        """
        lines: list[str] = []

        # If a specific story was requested, fetch it first.
        if story_id:
            try:
                story_uuid = uuid.UUID(str(story_id))
                story = await self._db.get(Story, story_uuid)
                if story:
                    lines.append(self._format_story(story))
            except (ValueError, TypeError):
                pass

        # Fetch recent curated stories (limit 10 for context-size control).
        stmt = (
            select(Story)
            .where(
                Story.trump_related.is_(False),
                Story.summary_plain.isnot(None),
            )
            .order_by(Story.created_at.desc())
            .limit(10)
        )
        result = await self._db.execute(stmt)
        recent_stories = result.scalars().all()

        # Avoid duplicating the specific story.
        seen_ids = {uuid.UUID(str(story_id))} if story_id else set()
        for s in recent_stories:
            if s.id in seen_ids:
                continue
            seen_ids.add(s.id)
            lines.append(self._format_story(s))

        if not lines:
            return "No stories available right now."

        return "\n\n".join(lines)

    @staticmethod
    def _format_story(story: Story) -> str:
        """Format a single story for inclusion in the system prompt."""
        category = (story.category or "general").replace("_", " ").title()
        summary = story.summary_plain or story.raw_snippet or ""
        return f"[{category}] {story.title}\n{summary}"
