"""One board per project: add projects and move existing tasks into a first one.

Revision ID: 0004_projects
Revises: 0003_last_seen
"""

from __future__ import annotations

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import UUID

revision = "0004_projects"
down_revision = "0003_last_seen"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "projects",
        sa.Column("id", UUID(as_uuid=True), primary_key=True),
        sa.Column(
            "owner_id",
            UUID(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("name", sa.String(60), nullable=False),
        sa.Column("color_todo", sa.String(7), nullable=True),
        sa.Column("color_doing", sa.String(7), nullable=True),
        sa.Column("color_done", sa.String(7), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_projects_owner_id", "projects", ["owner_id"])
    op.add_column("tasks", sa.Column("project_id", UUID(as_uuid=True), nullable=True))
    op.create_foreign_key(
        "fk_tasks_project_id", "tasks", "projects", ["project_id"], ["id"], ondelete="CASCADE"
    )
    op.create_index("ix_tasks_project_id", "tasks", ["project_id"])
    op.execute(
        """
        INSERT INTO projects (id, owner_id, name, created_at)
        SELECT gen_random_uuid(), owner_id, '', now() FROM tasks GROUP BY owner_id
        """
    )
    op.execute(
        """
        UPDATE tasks SET project_id = projects.id
        FROM projects WHERE projects.owner_id = tasks.owner_id
        """
    )


def downgrade() -> None:
    op.drop_index("ix_tasks_project_id", "tasks")
    op.drop_constraint("fk_tasks_project_id", "tasks", type_="foreignkey")
    op.drop_column("tasks", "project_id")
    op.drop_table("projects")
