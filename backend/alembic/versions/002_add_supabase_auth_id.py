"""Add supabase_auth_id column to users table.

Revision ID: 002_supabase_auth
Revises: 001_initial
Create Date: 2025-02-07 00:00:00.000000
"""
from __future__ import annotations

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import UUID

# revision identifiers, used by Alembic.
revision: str = "002_supabase_auth"
down_revision: Union[str, None] = "001_initial"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "users",
        sa.Column("supabase_auth_id", UUID(as_uuid=True), unique=True, nullable=True),
    )
    op.create_index("ix_users_supabase_auth_id", "users", ["supabase_auth_id"])


def downgrade() -> None:
    op.drop_index("ix_users_supabase_auth_id", table_name="users")
    op.drop_column("users", "supabase_auth_id")
