"""Up to five reminders on a task, each as many minutes before the due date as the person wants.

The columns of 0010 stay, so the API that is already running works before and after this.

Revision ID: 0011_many_reminders
Revises: 0010_reminders
"""

from __future__ import annotations

import sqlalchemy as sa
from alembic import op

revision = "0011_many_reminders"
down_revision = "0010_reminders"
branch_labels = None
depends_on = None

MINUTES = """CASE reminder WHEN 'off' THEN '{}'::int[] WHEN 'tenMinutes' THEN '{10}'
    WHEN 'oneHour' THEN '{60}' WHEN 'oneDay' THEN '{1440}' ELSE '{0}' END"""


def upgrade() -> None:
    op.add_column("tasks", sa.Column("reminders", sa.ARRAY(sa.Integer), nullable=True))
    op.add_column(
        "users",
        sa.Column("reminders", sa.ARRAY(sa.Integer), nullable=False, server_default="{0}"),
    )
    op.execute(f"UPDATE tasks SET reminders = {MINUTES} WHERE reminder IS NOT NULL")
    op.execute(f"UPDATE users SET reminders = {MINUTES} WHERE reminder <> 'onTime'")


def downgrade() -> None:
    op.drop_column("users", "reminders")
    op.drop_column("tasks", "reminders")
