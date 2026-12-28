from __future__ import annotations

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Query, status

from chiaro.application.activity_use_cases import MAX_STATS_DAYS, GetStats, RecordFocus
from chiaro.http.dependencies import (
    get_activity_repository,
    get_current_user_id,
    get_project_repository,
)
from chiaro.http.schemas import DayActivityResponse, RecordFocusRequest, StatsResponse
from chiaro.infrastructure.repositories import (
    SqlAlchemyActivityRepository,
    SqlAlchemyProjectRepository,
)

router = APIRouter(tags=["activity"])


@router.put("/focus-sessions/{session_id}", status_code=status.HTTP_204_NO_CONTENT)
def record_focus(
    session_id: UUID,
    body: RecordFocusRequest,
    user_id: Annotated[UUID, Depends(get_current_user_id)],
    activity: Annotated[SqlAlchemyActivityRepository, Depends(get_activity_repository)],
    projects: Annotated[SqlAlchemyProjectRepository, Depends(get_project_repository)],
) -> None:
    RecordFocus(activity, projects).execute(
        owner_id=user_id,
        session_id=session_id,
        project_id=body.project_id,
        seconds=body.seconds,
        ended_at=body.ended_at,
    )


@router.get("/stats", response_model=StatsResponse)
def get_stats(
    user_id: Annotated[UUID, Depends(get_current_user_id)],
    activity: Annotated[SqlAlchemyActivityRepository, Depends(get_activity_repository)],
    days: Annotated[int, Query(ge=1, le=MAX_STATS_DAYS)] = 7,
    tz: Annotated[str, Query(max_length=64)] = "UTC",
    project_id: UUID | None = None,
) -> StatsResponse:
    found = GetStats(activity).execute(
        owner_id=user_id, days=days, time_zone=tz, project_id=project_id
    )
    return StatsResponse(days=[DayActivityResponse.from_domain(day) for day in found])
