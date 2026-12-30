"""Initial schema — users, stories, emoji_comments, recaps.

Revision ID: 001_initial
Revises: None
Create Date: 2025-01-01 00:00:00.000000
"""
from __future__ import annotations

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import JSON, UUID

# revision identifiers, used by Alembic.
revision: str = "001_initial"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # ── users ──────────────────────────────────────────────────────────────
    op.create_table(
        "users",
        sa.Column("id", UUID(as_uuid=True), server_default=sa.text("gen_random_uuid()"), primary_key=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("auth_provider", sa.String(32), server_default=sa.text("'guest'"), nullable=False),
        sa.Column("last_open_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("topic_preferences", JSON, nullable=True),
        sa.Column("blocked_keywords", JSON, nullable=True),
        sa.Column("settings", JSON, nullable=True),
    )

    # ── stories ────────────────────────────────────────────────────────────
    op.create_table(
        "stories",
        sa.Column("id", UUID(as_uuid=True), server_default=sa.text("gen_random_uuid()"), primary_key=True),
        sa.Column("source", sa.String(255), nullable=True),
        sa.Column("title", sa.Text, nullable=False),
        sa.Column("url", sa.Text, nullable=True),
        sa.Column("published_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("raw_snippet", sa.Text, nullable=True),
        sa.Column("image_url", sa.Text, nullable=True),
        sa.Column("category", sa.String(128), nullable=True),
        sa.Column("politics_intensity", sa.Float, server_default=sa.text("0.0"), nullable=False),
        sa.Column("positivity_score", sa.Float, server_default=sa.text("0.5"), nullable=False),
        sa.Column("trump_related", sa.Boolean, server_default=sa.text("false"), nullable=False),
        sa.Column("summary_plain", sa.Text, nullable=True),
        sa.Column("summary_funny", sa.Text, nullable=True),
        sa.Column("content_extracted", sa.Text, nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
    )
    op.create_index("ix_stories_published_at", "stories", ["published_at"])
    op.create_index("ix_stories_category", "stories", ["category"])
    op.create_index("ix_stories_positivity_score", "stories", ["positivity_score"])
    op.create_index("ix_stories_politics_intensity", "stories", ["politics_intensity"])

    # ── emoji_comments ─────────────────────────────────────────────────────
    op.create_table(
        "emoji_comments",
        sa.Column("id", UUID(as_uuid=True), server_default=sa.text("gen_random_uuid()"), primary_key=True),
        sa.Column("story_id", UUID(as_uuid=True), sa.ForeignKey("stories.id", ondelete="CASCADE"), nullable=False),
        sa.Column("user_id", UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("emoji", sa.String(10), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
    )
    op.create_index("ix_emoji_comments_story_id", "emoji_comments", ["story_id"])
    op.create_index("ix_emoji_comments_user_id", "emoji_comments", ["user_id"])

    # ── recaps ─────────────────────────────────────────────────────────────
    op.create_table(
        "recaps",
        sa.Column("id", UUID(as_uuid=True), server_default=sa.text("gen_random_uuid()"), primary_key=True),
        sa.Column("user_id", UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("from_time", sa.DateTime(timezone=True), nullable=False),
        sa.Column("to_time", sa.DateTime(timezone=True), nullable=False),
        sa.Column("recap_text", sa.Text, nullable=True),
        sa.Column("highlight_story_ids", JSON, nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
    )
    op.create_index("ix_recaps_user_id", "recaps", ["user_id"])
    op.create_index("ix_recaps_created_at", "recaps", ["created_at"])


def downgrade() -> None:
    op.drop_table("recaps")
    op.drop_table("emoji_comments")
    op.drop_table("stories")
    op.drop_table("users")
