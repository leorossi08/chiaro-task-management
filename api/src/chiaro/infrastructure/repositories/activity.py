from __future__ import annotations

from datetime import UTC, datetime
from uuid import UUID

from sqlalchemy import func, select, text
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from chiaro.domain.activity import FocusSession, TaskCompletion
from chiaro.infrastructure.models import FocusSessionModel, TaskCompletionModel


class SqlAlchemyActivityRepository:
    def __init__(self, session: Session) -> None:
        self._session = session

    def lock_and_count_focus(self, *, owner_id: UUID, start: datetime, end: datetime) -> int:
        self._session.execute(
            text("SELECT pg_advisory_xact_lock(hashtext(:key))"), {"key": f"focus|{owner_id}"}
        )
        stmt = (
            select(func.count())
            .select_from(FocusSessionModel)
            .where(
                FocusSessionModel.owner_id == owner_id,
                FocusSessionModel.ended_at.between(start, end),
            )
        )
        return self._session.scalar(stmt) or 0

    def add_focus(self, session: FocusSession) -> None:
        self._session.execute(
            insert(FocusSessionModel)
            .values(
                id=session.id,
                owner_id=session.owner_id,
                project_id=session.project_id,
                seconds=session.seconds,
                ended_at=session.ended_at,
            )
            .on_conflict_do_nothing()
        )
        self._session.commit()

    def list_focus(
        self, *, owner_id: UUID, since: datetime | None = None, project_id: UUID | None = None
    ) -> list[FocusSession]:
        stmt = select(FocusSessionModel).where(FocusSessionModel.owner_id == owner_id)
        if since is not None:
            stmt = stmt.where(FocusSessionModel.ended_at >= since)
        if project_id is not None:
            stmt = stmt.where(FocusSessionModel.project_id == project_id)
        return [
            FocusSession(
                id=row.id,
                owner_id=row.owner_id,
                project_id=row.project_id,
                seconds=row.seconds,
                ended_at=row.ended_at.astimezone(UTC),
            )
            for row in self._session.scalars(stmt.order_by(FocusSessionModel.ended_at))
        ]

    def list_completions(
        self, *, owner_id: UUID, since: datetime | None = None, project_id: UUID | None = None
    ) -> list[TaskCompletion]:
        stmt = select(TaskCompletionModel).where(TaskCompletionModel.owner_id == owner_id)
        if since is not None:
            stmt = stmt.where(TaskCompletionModel.completed_at >= since)
        if project_id is not None:
            stmt = stmt.where(TaskCompletionModel.project_id == project_id)
        return [
            TaskCompletion(
                task_id=row.task_id,
                project_id=row.project_id,
                completed_at=row.completed_at.astimezone(UTC),
            )
            for row in self._session.scalars(stmt.order_by(TaskCompletionModel.completed_at))
        ]
