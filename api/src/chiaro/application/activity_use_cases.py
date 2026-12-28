from __future__ import annotations

from datetime import UTC, date, datetime, timedelta
from uuid import UUID
from zoneinfo import ZoneInfo

from chiaro.application.ports import ActivityRepository, ProjectRepository
from chiaro.domain.activity import DayActivity, FocusSession
from chiaro.domain.entities import utc_now
from chiaro.domain.errors import ConflictError, ValidationError

# 24 hours hold at most 57 sessions of 25 minutes.
MAX_FOCUS_PER_DAY = 60
MAX_STATS_DAYS = 200


class RecordFocus:
    def __init__(self, activity: ActivityRepository, projects: ProjectRepository) -> None:
        self._activity = activity
        self._projects = projects

    def execute(
        self,
        *,
        owner_id: UUID,
        session_id: UUID,
        project_id: UUID | None,
        seconds: int,
        ended_at: datetime,
    ) -> None:
        # The project may be gone by the time an offline session arrives; the hours still count.
        if (
            project_id is not None
            and self._projects.get(owner_id=owner_id, project_id=project_id) is None
        ):
            project_id = None
        session = FocusSession.create(
            id=session_id,
            owner_id=owner_id,
            project_id=project_id,
            seconds=seconds,
            ended_at=ended_at,
        )
        half_day = timedelta(hours=12)
        nearby = self._activity.lock_and_count_focus(
            owner_id=owner_id, start=session.ended_at - half_day, end=session.ended_at + half_day
        )
        if nearby >= MAX_FOCUS_PER_DAY:
            raise ConflictError("Too many focus sessions.", code="focus_limit_reached")
        self._activity.add_focus(session)


class GetStats:
    """Activity per calendar day, in the time zone of the person, ending today."""

    def __init__(self, activity: ActivityRepository) -> None:
        self._activity = activity

    def execute(
        self,
        *,
        owner_id: UUID,
        days: int,
        time_zone: str,
        project_id: UUID | None = None,
        now: datetime | None = None,
    ) -> list[DayActivity]:
        if not 1 <= days <= MAX_STATS_DAYS:
            raise ValidationError("Invalid number of days.", code="validation_error")
        try:
            zone = ZoneInfo(time_zone)
        except (KeyError, ValueError, OSError) as exc:
            raise ValidationError("Unknown time zone.", code="validation_error") from exc

        today = (now or utc_now()).astimezone(zone).date()
        first = today - timedelta(days=days - 1)
        since = datetime(first.year, first.month, first.day, tzinfo=zone).astimezone(UTC)

        seconds: dict[date, int] = {}
        counts: dict[date, int] = {}
        completed: dict[date, int] = {}
        for session in self._activity.list_focus(
            owner_id=owner_id, since=since, project_id=project_id
        ):
            day = session.ended_at.astimezone(zone).date()
            seconds[day] = seconds.get(day, 0) + session.seconds
            counts[day] = counts.get(day, 0) + 1
        for done in self._activity.list_completions(
            owner_id=owner_id, since=since, project_id=project_id
        ):
            day = done.completed_at.astimezone(zone).date()
            completed[day] = completed.get(day, 0) + 1

        return [
            DayActivity(
                day=day,
                focus_seconds=seconds.get(day, 0),
                focus_count=counts.get(day, 0),
                tasks_completed=completed.get(day, 0),
            )
            for day in (first + timedelta(days=offset) for offset in range(days))
        ]
