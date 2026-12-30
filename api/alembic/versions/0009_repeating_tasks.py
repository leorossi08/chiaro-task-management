"""Tasks that come back after being completed.

Both columns accept nothing, so the API that is already running works before and after this.

Revision ID: 0009_repeating_tasks
Revises: 0008_device_sessions
"""

from __future__ import annotations

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import UUID

revision = "0009_repeating_tasks"
down_revision = "0008_device_sessions"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("tasks", sa.Column("repeat", sa.String(20), nullable=True))
    op.add_column("tasks", sa.Column("series", UUID(as_uuid=True), nullable=True))


def downgrade() -> None:
    op.drop_column("tasks", "series")
    op.drop_column("tasks", "repeat")
