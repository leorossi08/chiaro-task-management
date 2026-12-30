from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime
from typing import Any
from uuid import UUID

from chiaro.domain.entities import utc_now
from chiaro.domain.errors import ValidationError

MAX_NOTE_STROKES = 5_000
# A full page of handwriting has about 15 thousand. 30 thousand take about 500 KB.
MAX_NOTE_POINTS = 30_000


@dataclass(frozen=True)
class NoteHead:
    """A note without its strokes, to tell whether a copy is up to date."""

    id: UUID
    task_id: UUID
    # Chosen by who saved it. The same version means the same strokes.
    version: UUID
    created_at: datetime


@dataclass(frozen=True)
class Note(NoteHead):
    """A sheet written by hand. The client picks the id, so sending it twice is harmless."""

    owner_id: UUID
    strokes: list[dict[str, Any]]

    @classmethod
    def create(
        cls,
        *,
        id: UUID,
        owner_id: UUID,
        task_id: UUID,
        version: UUID,
        strokes: list[dict[str, Any]],
    ) -> Note:
        points = sum(len(stroke["points"]) for stroke in strokes)
        if len(strokes) > MAX_NOTE_STROKES or points > MAX_NOTE_POINTS:
            raise ValidationError("This note is too long.", code="note_too_long")
        return cls(
            id=id,
            owner_id=owner_id,
            task_id=task_id,
            version=version,
            strokes=strokes,
            created_at=utc_now(),
        )
