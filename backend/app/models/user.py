"""User ORM model."""

from __future__ import annotations

import uuid
from datetime import datetime, timezone

from sqlalchemy import DateTime, String, text
from sqlalchemy.dialects.postgresql import JSON, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


class User(Base):
    __tablename__ = "users"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
        server_default=text("gen_random_uuid()"),
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        server_default=text("now()"),
        nullable=False,
    )
    auth_provider: Mapped[str] = mapped_column(
        String(32),
        default="guest",
        server_default=text("'guest'"),
        nullable=False,
    )
    supabase_auth_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        unique=True,
        nullable=True,
        index=True,
    )
    last_open_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )
    topic_preferences: Mapped[dict | None] = mapped_column(
        JSON,
        nullable=True,
        default=None,
    )
    blocked_keywords: Mapped[list | None] = mapped_column(
        JSON,
        nullable=True,
        default=None,
    )
    settings: Mapped[dict | None] = mapped_column(
        JSON,
        nullable=True,
        default=None,
    )

    # -- relationships -------------------------------------------------------
    emoji_comments = relationship(
        "EmojiComment",
        back_populates="user",
        lazy="selectin",
    )
    recaps = relationship(
        "Recap",
        back_populates="user",
        lazy="selectin",
    )
