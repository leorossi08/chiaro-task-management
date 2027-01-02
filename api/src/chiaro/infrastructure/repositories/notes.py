from __future__ import annotations

from datetime import UTC
from uuid import UUID

from sqlalchemy import delete, func, select, text
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from chiaro.domain.errors import ConflictError, NotFoundError
from chiaro.domain.notes import Note, NoteHead
from chiaro.infrastructure.models import NoteModel


def _to_note(model: NoteModel) -> Note:
    return Note(
        id=model.id,
        owner_id=model.owner_id,
        task_id=model.task_id,
        version=model.version,
        strokes=model.strokes,
        created_at=model.created_at.astimezone(UTC),
    )


class SqlAlchemyNoteRepository:
    def __init__(self, session: Session) -> None:
        self._session = session

    def list_heads(self, *, owner_id: UUID) -> list[NoteHead]:
        rows = self._session.execute(
            select(NoteModel.id, NoteModel.task_id, NoteModel.version, NoteModel.created_at)
            .where(NoteModel.owner_id == owner_id)
            .order_by(NoteModel.created_at, NoteModel.id)
        )
        return [
            NoteHead(
                id=row.id,
                task_id=row.task_id,
                version=row.version,
                created_at=row.created_at.astimezone(UTC),
            )
            for row in rows
        ]

    def list_all(self, *, owner_id: UUID) -> list[Note]:
        stmt = (
            select(NoteModel)
            .where(NoteModel.owner_id == owner_id)
            .order_by(NoteModel.created_at, NoteModel.id)
        )
        return [_to_note(row) for row in self._session.scalars(stmt)]

    def get(self, *, owner_id: UUID, note_id: UUID) -> Note | None:
        model = self._session.scalar(
            select(NoteModel).where(NoteModel.id == note_id, NoteModel.owner_id == owner_id)
        )
        return _to_note(model) if model is not None else None

    def lock_and_count_others(self, *, owner_id: UUID, note_id: UUID) -> int:
        self._session.execute(
            text("SELECT pg_advisory_xact_lock(hashtext(:key))"), {"key": f"notes|{owner_id}"}
        )
        stmt = (
            select(func.count())
            .select_from(NoteModel)
            .where(NoteModel.owner_id == owner_id, NoteModel.id != note_id)
        )
        return self._session.scalar(stmt) or 0

    def save(self, note: Note) -> None:
        stmt = insert(NoteModel).values(
            id=note.id,
            owner_id=note.owner_id,
            task_id=note.task_id,
            version=note.version,
            strokes=note.strokes,
            created_at=note.created_at,
        )
        try:
            saved = self._session.scalar(
                stmt.on_conflict_do_update(
                    index_elements=[NoteModel.id],
                    set_={"version": stmt.excluded.version, "strokes": stmt.excluded.strokes},
                    where=NoteModel.owner_id == note.owner_id,
                ).returning(NoteModel.id)
            )
        except IntegrityError as exc:
            # The task was deleted a moment ago.
            self._session.rollback()
            raise NotFoundError("Task not found.", code="task_not_found") from exc
        if saved is None:
            self._session.rollback()
            raise ConflictError("This id is already in use.")
        self._session.commit()

    def delete(self, *, owner_id: UUID, note_id: UUID) -> None:
        self._session.execute(
            delete(NoteModel).where(NoteModel.id == note_id, NoteModel.owner_id == owner_id)
        )
        self._session.commit()
