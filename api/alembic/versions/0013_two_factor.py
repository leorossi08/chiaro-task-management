"""Two-step verification with authenticator apps.

Four new tables and nothing changed in the others, so the API that is already running works
before and after this.

Revision ID: 0013_two_factor
Revises: 0011_many_reminders
"""

from __future__ import annotations

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import UUID

revision = "0013_two_factor"
down_revision = "0011_many_reminders"
branch_labels = None
depends_on = None


def _owner() -> sa.Column[object]:
    # Everything hangs from two_factor: deleting that row turns the protection off.
    return sa.Column(
        "user_id",
        UUID(as_uuid=True),
        sa.ForeignKey("two_factor.user_id", ondelete="CASCADE"),
        nullable=False,
    )


def upgrade() -> None:
    op.create_table(
        "two_factor",
        sa.Column(
            "user_id",
            UUID(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            primary_key=True,
        ),
        sa.Column("secret", sa.LargeBinary(), nullable=False),
        sa.Column("enabled_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("last_step", sa.Integer(), nullable=False),
        sa.Column("failures", sa.Integer(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_table(
        "recovery_codes",
        sa.Column("id", UUID(as_uuid=True), primary_key=True),
        _owner(),
        sa.Column("code_hash", sa.String(255), nullable=False),
    )
    op.create_index("ix_recovery_codes_user_id", "recovery_codes", ["user_id"])
    op.create_table(
        "trusted_browsers",
        sa.Column("id", UUID(as_uuid=True), primary_key=True),
        _owner(),
        sa.Column("token_hash", sa.String(64), nullable=False),
        sa.Column("name", sa.String(40), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_trusted_browsers_user_id", "trusted_browsers", ["user_id"])
    op.create_table(
        "login_challenges",
        sa.Column("token_hash", sa.String(64), primary_key=True),
        _owner(),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_login_challenges_user_id", "login_challenges", ["user_id"])


def downgrade() -> None:
    op.drop_table("login_challenges")
    op.drop_table("trusted_browsers")
    op.drop_table("recovery_codes")
    op.drop_table("two_factor")
