"""When the phone warns about a due date, now chosen on the site too.

Both columns fill themselves in, so the API that is already running works before and after this.

Revision ID: 0010_reminders
Revises: 0009_repeating_tasks
"""

from __future__ import annotations

import sqlalchemy as sa
from alembic import op

revision = "0010_reminders"
down_revision = "0009_repeating_tasks"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("tasks", sa.Column("reminder", sa.String(12), nullable=True))
    op.add_column(
        "users", sa.Column("reminder", sa.String(12), nullable=False, server_default="onTime")
    )


def downgrade() -> None:
    op.drop_column("users", "reminder")
    op.drop_column("tasks", "reminder")
