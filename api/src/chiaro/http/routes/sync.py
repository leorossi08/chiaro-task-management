from __future__ import annotations

import hashlib
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Request, Response, status
from sqlalchemy.orm import Session

from chiaro.application.auth_use_cases import GetProfile
from chiaro.application.project_use_cases import ListProjects
from chiaro.domain.entities import utc_now
from chiaro.http.dependencies import (
    get_current_user_id,
    get_db_session,
    get_note_repository,
    get_project_repository,
    get_task_repository,
    get_user_repository,
)
from chiaro.http.schemas import (
    NoteHeadResponse,
    ProjectResponse,
    SyncResponse,
    TaskResponse,
    UserResponse,
)
from chiaro.infrastructure.repositories import (
    SqlAlchemyNoteRepository,
    SqlAlchemyProjectRepository,
    SqlAlchemyTaskRepository,
    SqlAlchemyUserRepository,
)

router = APIRouter(tags=["sync"])


@router.get(
    "/sync",
    response_model=SyncResponse,
    responses={status.HTTP_304_NOT_MODIFIED: {"description": "The copy is up to date."}},
)
def get_everything(
    request: Request,
    user_id: Annotated[UUID, Depends(get_current_user_id)],
    session: Annotated[Session, Depends(get_db_session)],
    users: Annotated[SqlAlchemyUserRepository, Depends(get_user_repository)],
    projects: Annotated[SqlAlchemyProjectRepository, Depends(get_project_repository)],
    tasks: Annotated[SqlAlchemyTaskRepository, Depends(get_task_repository)],
    notes: Annotated[SqlAlchemyNoteRepository, Depends(get_note_repository)],
) -> Response:
    # Someone who only uses the phone app must count as active, even when nothing changed.
    users.mark_seen(user_id, utc_now())
    ListProjects(projects).execute(owner_id=user_id)  # Creates the first one.

    # One snapshot for the queries below: a task never arrives without its project.
    session.rollback()
    session.connection(execution_options={"isolation_level": "REPEATABLE READ"})
    body = SyncResponse(
        user=UserResponse.from_domain(GetProfile(users=users).execute(user_id=user_id)),
        projects=[ProjectResponse.from_domain(p) for p in projects.list_projects(owner_id=user_id)],
        tasks=[TaskResponse.from_domain(t) for t in tasks.list_all(owner_id=user_id)],
        notes=[NoteHeadResponse.from_domain(n) for n in notes.list_heads(owner_id=user_id)],
    ).model_dump_json()

    digest = hashlib.sha256(body.encode()).hexdigest()
    headers = {"ETag": f'"{digest}"', "Cache-Control": "private, no-cache"}
    # A proxy that compresses the answer may turn the tag into W/"...".
    if digest in request.headers.get("if-none-match", ""):
        return Response(status_code=status.HTTP_304_NOT_MODIFIED, headers=headers)
    return Response(content=body, media_type="application/json", headers=headers)
