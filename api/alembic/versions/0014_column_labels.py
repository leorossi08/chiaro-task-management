"""Custom column labels per project.

Adds three nullable columns on `projects` so each board can rename Todo / Doing / Done.

Revision ID: 0014_column_labels
Revises: 0012_notes
"""

from __future__ import annotations

import sqlalchemy as sa
from alembic import op

revision = "0014_column_labels"
down_revision = "0012_notes"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("projects", sa.Column("label_todo", sa.String(length=24), nullable=True))
    op.add_column("projects", sa.Column("label_doing", sa.String(length=24), nullable=True))
    op.add_column("projects", sa.Column("label_done", sa.String(length=24), nullable=True))


def downgrade() -> None:
    op.drop_column("projects", "label_done")
    op.drop_column("projects", "label_doing")
    op.drop_column("projects", "label_todo")
