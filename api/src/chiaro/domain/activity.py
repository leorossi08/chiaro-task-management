from __future__ import annotations

from dataclasses import dataclass
from datetime import UTC, date, datetime, timedelta
from uuid import UUID

from chiaro.domain.entities import utc_now
from chiaro.domain.errors import ValidationError

MAX_FOCUS_SECONDS = 2 * 60 * 60
MAX_FOCUS_AGE = timedelta(days=30)


@dataclass(frozen=True)
class FocusSession:
    """One finished pomodoro. The client picks the id, so sending it twice is harmless."""

    id: UUID
    owner_id: UUID
    project_id: UUID | None
    seconds: int
    ended_at: datetime

    @classmethod
    def create(
        cls,
        *,
        id: UUID,
        owner_id: UUID,
        project_id: UUID | None,
        seconds: int,
        ended_at: datetime,
    ) -> FocusSession:
        now = utc_now()
        # A device clock slightly ahead must not create sessions in the future.
        ended = min(ended_at.astimezone(UTC), now)
        if not 1 <= seconds <= MAX_FOCUS_SECONDS or ended < now - MAX_FOCUS_AGE:
            raise ValidationError("Invalid focus session.", code="invalid_focus_session")
        return cls(id=id, owner_id=owner_id, project_id=project_id, seconds=seconds, ended_at=ended)


@dataclass(frozen=True)
class TaskCompletion:
    """Outlives the task, so emptying the trash does not rewrite the history."""

    task_id: UUID
    project_id: UUID | None
    completed_at: datetime


@dataclass(frozen=True)
class DayActivity:
    day: date
    focus_seconds: int = 0
    focus_count: int = 0
    tasks_completed: int = 0
