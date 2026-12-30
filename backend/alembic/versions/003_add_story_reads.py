"""Add story_reads table for tracking article reads.

Revision ID: 003_story_reads
Revises: 002_supabase_auth
"""

from typing import Union

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import UUID

# revision identifiers
revision: str = "003_story_reads"
down_revision: Union[str, None] = "002_supabase_auth"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "story_reads",
        sa.Column("id", UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("user_id", UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("story_id", UUID(as_uuid=True), sa.ForeignKey("stories.id", ondelete="CASCADE"), nullable=False),
        sa.Column("read_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.UniqueConstraint("user_id", "story_id", name="uq_story_reads_user_story"),
    )
    op.create_index("ix_story_reads_user_read_at", "story_reads", ["user_id", sa.text("read_at DESC")])


def downgrade() -> None:
    op.drop_index("ix_story_reads_user_read_at", table_name="story_reads")
    op.drop_table("story_reads")
