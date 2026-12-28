"""History for the performance dashboard: finished pomodoros and completed tasks.

Revision ID: 0005_activity
Revises: 0004_projects
"""

from __future__ import annotations

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import UUID

revision = "0005_activity"
down_revision = "0004_projects"
branch_labels = None
depends_on = None


def _owner_and_project() -> tuple[sa.Column[object], sa.Column[object]]:
    return (
        sa.Column(
            "owner_id",
            UUID(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            nullable=False,
        ),
        # Deleting a project must not erase the hours spent on it.
        sa.Column(
            "project_id",
            UUID(as_uuid=True),
            sa.ForeignKey("projects.id", ondelete="SET NULL"),
            nullable=True,
        ),
    )


def upgrade() -> None:
    op.create_table(
        "focus_sessions",
        sa.Column("id", UUID(as_uuid=True), primary_key=True),
        *_owner_and_project(),
        sa.Column("seconds", sa.Integer(), nullable=False),
        sa.Column("ended_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_focus_sessions_owner_ended", "focus_sessions", ["owner_id", "ended_at"])
    op.create_index("ix_focus_sessions_project_id", "focus_sessions", ["project_id"])
    # Not backfilled: until now nobody stored when a task was completed.
    op.create_table(
        "task_completions",
        sa.Column("task_id", UUID(as_uuid=True), primary_key=True),
        *_owner_and_project(),
        sa.Column("completed_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index(
        "ix_task_completions_owner_completed", "task_completions", ["owner_id", "completed_at"]
    )
    op.create_index("ix_task_completions_project_id", "task_completions", ["project_id"])


def downgrade() -> None:
    op.drop_table("task_completions")
    op.drop_table("focus_sessions")
