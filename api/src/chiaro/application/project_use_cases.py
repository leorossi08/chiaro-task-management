from __future__ import annotations

from collections.abc import Mapping
from uuid import UUID

from chiaro.application.ports import ProjectRepository
from chiaro.domain.entities import (
    Project,
    normalize_color,
    normalize_column_label,
    normalize_project_name,
)
from chiaro.domain.errors import ConflictError, NotFoundError

DEFAULT_MAX_PROJECTS = 10


class ListProjects:
    """Every account has at least one project; the first one is created on demand."""

    def __init__(self, projects: ProjectRepository) -> None:
        self._projects = projects

    def execute(self, *, owner_id: UUID) -> list[Project]:
        found = self._projects.list_projects(owner_id=owner_id)
        if found:
            return found
        self._projects.lock(owner_id=owner_id)
        found = self._projects.list_projects(owner_id=owner_id)
        return found or [self._projects.add(Project.first(owner_id=owner_id))]


class GetProject:
    def __init__(self, projects: ProjectRepository) -> None:
        self._projects = projects

    def execute(self, *, owner_id: UUID, project_id: UUID) -> Project:
        project = self._projects.get(owner_id=owner_id, project_id=project_id)
        if project is None:
            raise NotFoundError("Project not found.", code="project_not_found")
        return project


class CreateProject:
    def __init__(
        self, projects: ProjectRepository, max_projects: int = DEFAULT_MAX_PROJECTS
    ) -> None:
        self._projects = projects
        self._max_projects = max_projects

    def execute(self, *, owner_id: UUID, name: str, project_id: UUID | None = None) -> Project:
        """With a `project_id`, sending it again returns the project already stored."""
        project = Project.create(owner_id=owner_id, name=name, id=project_id)
        ListProjects(self._projects).execute(owner_id=owner_id)
        self._projects.lock(owner_id=owner_id)
        found = self._projects.list_projects(owner_id=owner_id)
        stored = next((p for p in found if p.id == project.id), None)
        if stored is not None:
            return stored
        if len(found) >= self._max_projects:
            raise ConflictError("Project limit reached.", code="project_limit_reached")
        return self._projects.add(project)


class UpdateProject:
    def __init__(self, projects: ProjectRepository) -> None:
        self._projects = projects

    def execute(
        self, *, owner_id: UUID, project_id: UUID, changes: Mapping[str, str | None]
    ) -> Project:
        """Only the keys present in `changes` are touched; a null colour restores the default."""
        project = GetProject(self._projects).execute(owner_id=owner_id, project_id=project_id)
        name = changes.get("name")
        if name is not None:
            project.name = normalize_project_name(name)
        for key in ("color_todo", "color_doing", "color_done"):
            if key in changes:
                setattr(project, key, normalize_color(changes[key]))
        for key in ("label_todo", "label_doing", "label_done"):
            if key in changes:
                setattr(project, key, normalize_column_label(changes[key]))
        return self._projects.save(project)


class DeleteProject:
    def __init__(self, projects: ProjectRepository) -> None:
        self._projects = projects

    def execute(self, *, owner_id: UUID, project_id: UUID) -> None:
        GetProject(self._projects).execute(owner_id=owner_id, project_id=project_id)
        self._projects.lock(owner_id=owner_id)
        if len(self._projects.list_projects(owner_id=owner_id)) <= 1:
            raise ConflictError("The last project cannot be deleted.", code="last_project")
        self._projects.delete(owner_id=owner_id, project_id=project_id)
