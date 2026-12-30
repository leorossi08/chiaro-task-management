from __future__ import annotations

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Query, status

from chiaro.application.project_use_cases import GetProject, ListProjects
from chiaro.application.task_use_cases import (
    CreateTask,
    DeleteTask,
    DuplicateTask,
    GetTask,
    ListTags,
    ListTasks,
    MoveTask,
    PurgeTask,
    RestoreTask,
    UpdateTask,
)
from chiaro.domain.entities import TaskSort, TaskStatus
from chiaro.http.dependencies import (
    get_app_settings,
    get_current_user_id,
    get_project_repository,
    get_task_repository,
)
from chiaro.http.schemas import (
    CreateTaskRequest,
    MoveTaskRequest,
    TagListResponse,
    TaskListResponse,
    TaskResponse,
    UpdateTaskRequest,
)
from chiaro.infrastructure.config import Settings
from chiaro.infrastructure.repositories import SqlAlchemyProjectRepository, SqlAlchemyTaskRepository

router = APIRouter(prefix="/tasks", tags=["tasks"])


@router.get("", response_model=TaskListResponse)
def list_tasks(
    user_id: Annotated[UUID, Depends(get_current_user_id)],
    repo: Annotated[SqlAlchemyTaskRepository, Depends(get_task_repository)],
    status_filter: Annotated[TaskStatus | None, Query(alias="status")] = None,
    search: str | None = None,
    tag: str | None = None,
    overdue: bool = False,
    deleted: bool = False,
    sort: TaskSort = TaskSort.POSITION,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=50, ge=1, le=100),
    project_id: UUID | None = None,
) -> TaskListResponse:
    result = ListTasks(reader=repo).execute(
        owner_id=user_id,
        status=status_filter,
        search=search,
        tag=tag,
        overdue=overdue,
        only_deleted=deleted,
        sort=sort,
        page=page,
        page_size=page_size,
        project_id=project_id,
    )
    return TaskListResponse(
        items=[TaskResponse.from_domain(task) for task in result.items],
        total=result.total,
        page=result.page,
        page_size=result.page_size,
        has_more=result.has_more,
    )


@router.get("/tags", response_model=TagListResponse)
def list_tags(
    user_id: Annotated[UUID, Depends(get_current_user_id)],
    repo: Annotated[SqlAlchemyTaskRepository, Depends(get_task_repository)],
    project_id: UUID | None = None,
) -> TagListResponse:
    tags = ListTags(reader=repo).execute(owner_id=user_id, project_id=project_id)
    return TagListResponse(tags=tags)


@router.post("", response_model=TaskResponse, status_code=status.HTTP_201_CREATED)
def create_task(
    body: CreateTaskRequest,
    user_id: Annotated[UUID, Depends(get_current_user_id)],
    repo: Annotated[SqlAlchemyTaskRepository, Depends(get_task_repository)],
    settings: Annotated[Settings, Depends(get_app_settings)],
    projects: Annotated[SqlAlchemyProjectRepository, Depends(get_project_repository)],
) -> TaskResponse:
    if body.project_id is None:
        project = ListProjects(projects).execute(owner_id=user_id)[0]
    else:
        project = GetProject(projects).execute(owner_id=user_id, project_id=body.project_id)
    task = CreateTask(reader=repo, writer=repo, max_tasks=settings.max_tasks_per_user).execute(
        owner_id=user_id,
        title=body.title,
        description=body.description,
        status=body.status,
        due_at=body.due_at,
        tags=body.tags,
        project_id=project.id,
        task_id=body.id,
        completed_at=body.completed_at,
        repeat=body.repeat,
        reminders=body.reminders,
    )
    return TaskResponse.from_domain(task)


@router.get("/{task_id}", response_model=TaskResponse)
def get_task(
    task_id: UUID,
    user_id: Annotated[UUID, Depends(get_current_user_id)],
    repo: Annotated[SqlAlchemyTaskRepository, Depends(get_task_repository)],
) -> TaskResponse:
    task = GetTask(reader=repo).execute(owner_id=user_id, task_id=task_id)
    return TaskResponse.from_domain(task)


@router.patch("/{task_id}", response_model=TaskResponse)
def update_task(
    task_id: UUID,
    body: UpdateTaskRequest,
    user_id: Annotated[UUID, Depends(get_current_user_id)],
    repo: Annotated[SqlAlchemyTaskRepository, Depends(get_task_repository)],
) -> TaskResponse:
    task = UpdateTask(reader=repo, writer=repo).execute(
        owner_id=user_id,
        task_id=task_id,
        title=body.title,
        description=body.description,
        status=body.status,
        due_at=body.due_at,
        clear_due_at=body.clear_due_at,
        tags=body.tags,
        completed_at=body.completed_at,
        repeat=body.repeat,
        clear_repeat=body.clear_repeat,
        reminders=body.reminders,
        clear_reminders=body.clear_reminders,
        next_due_at=body.next_due_at,
    )
    return TaskResponse.from_domain(task)


@router.post("/{task_id}/move", response_model=TaskResponse)
def move_task(
    task_id: UUID,
    body: MoveTaskRequest,
    user_id: Annotated[UUID, Depends(get_current_user_id)],
    repo: Annotated[SqlAlchemyTaskRepository, Depends(get_task_repository)],
) -> TaskResponse:
    task = MoveTask(writer=repo).execute(
        owner_id=user_id,
        task_id=task_id,
        target_status=body.status,
        target_position=body.position,
        completed_at=body.completed_at,
        next_due_at=body.next_due_at,
    )
    return TaskResponse.from_domain(task)


@router.post(
    "/{task_id}/duplicate", response_model=TaskResponse, status_code=status.HTTP_201_CREATED
)
def duplicate_task(
    task_id: UUID,
    user_id: Annotated[UUID, Depends(get_current_user_id)],
    repo: Annotated[SqlAlchemyTaskRepository, Depends(get_task_repository)],
    settings: Annotated[Settings, Depends(get_app_settings)],
) -> TaskResponse:
    task = DuplicateTask(reader=repo, writer=repo, max_tasks=settings.max_tasks_per_user).execute(
        owner_id=user_id, task_id=task_id
    )
    return TaskResponse.from_domain(task)


@router.delete("/{task_id}", response_model=TaskResponse)
def delete_task(
    task_id: UUID,
    user_id: Annotated[UUID, Depends(get_current_user_id)],
    repo: Annotated[SqlAlchemyTaskRepository, Depends(get_task_repository)],
) -> TaskResponse:
    task = DeleteTask(reader=repo, writer=repo).execute(owner_id=user_id, task_id=task_id)
    return TaskResponse.from_domain(task)


@router.post("/{task_id}/restore", response_model=TaskResponse)
def restore_task(
    task_id: UUID,
    user_id: Annotated[UUID, Depends(get_current_user_id)],
    repo: Annotated[SqlAlchemyTaskRepository, Depends(get_task_repository)],
) -> TaskResponse:
    task = RestoreTask(reader=repo, writer=repo).execute(owner_id=user_id, task_id=task_id)
    return TaskResponse.from_domain(task)


@router.delete("/{task_id}/purge", status_code=status.HTTP_204_NO_CONTENT)
def purge_task(
    task_id: UUID,
    user_id: Annotated[UUID, Depends(get_current_user_id)],
    repo: Annotated[SqlAlchemyTaskRepository, Depends(get_task_repository)],
) -> None:
    PurgeTask(writer=repo).execute(owner_id=user_id, task_id=task_id)
