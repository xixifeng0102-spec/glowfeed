"""Add chat_messages table with pgvector for RAG-ready chat history.

Revision ID: 004_chat_messages
Revises: 003_story_reads
"""

from typing import Union

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import UUID

# revision identifiers
revision: str = "004_chat_messages"
down_revision: Union[str, None] = "003_story_reads"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Enable pgvector extension
    op.execute("CREATE EXTENSION IF NOT EXISTS vector")

    op.create_table(
        "chat_messages",
        sa.Column("id", UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("user_id", UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("session_id", UUID(as_uuid=True), nullable=False),
        sa.Column("role", sa.String(16), nullable=False),
        sa.Column("content", sa.Text(), nullable=False),
        sa.Column("embedding", sa.Column, nullable=True),  # pgvector VECTOR(1536) — handled via raw SQL below
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.CheckConstraint("role IN ('user', 'assistant')", name="ck_chat_messages_role"),
    )

    # Add the vector column via raw SQL (sqlalchemy doesn't natively support pgvector types)
    op.execute("ALTER TABLE chat_messages ADD COLUMN IF NOT EXISTS embedding VECTOR(1536)")

    op.create_index("ix_chat_messages_session", "chat_messages", ["session_id", sa.text("created_at")])
    op.create_index("ix_chat_messages_user", "chat_messages", ["user_id", sa.text("created_at DESC")])


def downgrade() -> None:
    op.drop_index("ix_chat_messages_user", table_name="chat_messages")
    op.drop_index("ix_chat_messages_session", table_name="chat_messages")
    op.drop_table("chat_messages")
