from __future__ import annotations

from typing import Any
from uuid import UUID

from chiaro.application.ports import NoteRepository, TaskReader
from chiaro.domain.errors import ConflictError, NotFoundError
from chiaro.domain.notes import Note


class SaveNote:
    """Creates the note or replaces its strokes. The last one to arrive wins."""

    def __init__(self, notes: NoteRepository, tasks: TaskReader, *, max_notes: int) -> None:
        self._notes = notes
        self._tasks = tasks
        self._max_notes = max_notes

    def execute(
        self,
        *,
        owner_id: UUID,
        note_id: UUID,
        task_id: UUID,
        version: UUID,
        strokes: list[dict[str, Any]],
    ) -> None:
        note = Note.create(
            id=note_id, owner_id=owner_id, task_id=task_id, version=version, strokes=strokes
        )
        # Also in the trash: the note may have been written just before the task went there.
        if self._tasks.get_by_id(owner_id=owner_id, task_id=task_id) is None:
            raise NotFoundError("Task not found.", code="task_not_found")
        others = self._notes.lock_and_count_others(owner_id=owner_id, note_id=note_id)
        if others >= self._max_notes:
            raise ConflictError("Too many notes.", code="note_limit_reached")
        self._notes.save(note)


class GetNote:
    def __init__(self, notes: NoteRepository) -> None:
        self._notes = notes

    def execute(self, *, owner_id: UUID, note_id: UUID) -> Note:
        note = self._notes.get(owner_id=owner_id, note_id=note_id)
        if note is None:
            raise NotFoundError("Note not found.", code="note_not_found")
        return note
