"""Track when each account was last used, to remove inactive ones.

Revision ID: 0003_last_seen
Revises: 0002_auth_attempts
"""

from __future__ import annotations

import sqlalchemy as sa
from alembic import op

revision = "0003_last_seen"
down_revision = "0002_auth_attempts"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "users",
        sa.Column(
            "last_seen_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()
        ),
    )


def downgrade() -> None:
    op.drop_column("users", "last_seen_at")
