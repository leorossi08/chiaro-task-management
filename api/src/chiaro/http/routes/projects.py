from __future__ import annotations

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, status

from chiaro.application.project_use_cases import (
    CreateProject,
    DeleteProject,
    ListProjects,
    UpdateProject,
)
from chiaro.http.dependencies import (
    get_app_settings,
    get_current_user_id,
    get_project_repository,
)
from chiaro.http.schemas import CreateProjectRequest, ProjectResponse, UpdateProjectRequest
from chiaro.infrastructure.config import Settings
from chiaro.infrastructure.repositories import SqlAlchemyProjectRepository

router = APIRouter(prefix="/projects", tags=["projects"])


@router.get("", response_model=list[ProjectResponse])
def list_projects(
    user_id: Annotated[UUID, Depends(get_current_user_id)],
    repo: Annotated[SqlAlchemyProjectRepository, Depends(get_project_repository)],
) -> list[ProjectResponse]:
    return [ProjectResponse.from_domain(p) for p in ListProjects(repo).execute(owner_id=user_id)]


@router.post("", response_model=ProjectResponse, status_code=status.HTTP_201_CREATED)
def create_project(
    body: CreateProjectRequest,
    user_id: Annotated[UUID, Depends(get_current_user_id)],
    repo: Annotated[SqlAlchemyProjectRepository, Depends(get_project_repository)],
    settings: Annotated[Settings, Depends(get_app_settings)],
) -> ProjectResponse:
    use_case = CreateProject(repo, max_projects=settings.max_projects_per_user)
    return ProjectResponse.from_domain(
        use_case.execute(owner_id=user_id, name=body.name, project_id=body.id)
    )


@router.patch("/{project_id}", response_model=ProjectResponse)
def update_project(
    project_id: UUID,
    body: UpdateProjectRequest,
    user_id: Annotated[UUID, Depends(get_current_user_id)],
    repo: Annotated[SqlAlchemyProjectRepository, Depends(get_project_repository)],
) -> ProjectResponse:
    project = UpdateProject(repo).execute(
        owner_id=user_id, project_id=project_id, changes=body.model_dump(exclude_unset=True)
    )
    return ProjectResponse.from_domain(project)


@router.delete("/{project_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_project(
    project_id: UUID,
    user_id: Annotated[UUID, Depends(get_current_user_id)],
    repo: Annotated[SqlAlchemyProjectRepository, Depends(get_project_repository)],
) -> None:
    DeleteProject(repo).execute(owner_id=user_id, project_id=project_id)
