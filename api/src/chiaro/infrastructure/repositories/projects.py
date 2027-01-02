from __future__ import annotations

from datetime import UTC
from uuid import UUID

from sqlalchemy import delete, select, text, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from chiaro.domain.entities import Project
from chiaro.domain.errors import ConflictError
from chiaro.infrastructure.models import ProjectModel


def _to_project(model: ProjectModel) -> Project:
    return Project(
        id=model.id,
        owner_id=model.owner_id,
        name=model.name,
        color_todo=model.color_todo,
        color_doing=model.color_doing,
        color_done=model.color_done,
        label_todo=model.label_todo,
        label_doing=model.label_doing,
        label_done=model.label_done,
        created_at=model.created_at.astimezone(UTC),
    )


class SqlAlchemyProjectRepository:
    def __init__(self, session: Session) -> None:
        self._session = session

    def list_projects(self, *, owner_id: UUID) -> list[Project]:
        stmt = (
            select(ProjectModel)
            .where(ProjectModel.owner_id == owner_id)
            .order_by(ProjectModel.created_at.asc(), ProjectModel.id.asc())
        )
        return [_to_project(row) for row in self._session.scalars(stmt).all()]

    def get(self, *, owner_id: UUID, project_id: UUID) -> Project | None:
        model = self._session.scalar(
            select(ProjectModel).where(
                ProjectModel.id == project_id, ProjectModel.owner_id == owner_id
            )
        )
        return _to_project(model) if model is not None else None

    def lock(self, *, owner_id: UUID) -> None:
        self._session.execute(
            text("SELECT pg_advisory_xact_lock(hashtext(:key))"), {"key": f"projects|{owner_id}"}
        )

    def add(self, project: Project) -> Project:
        self._session.add(
            ProjectModel(
                id=project.id,
                owner_id=project.owner_id,
                name=project.name,
                color_todo=project.color_todo,
                color_doing=project.color_doing,
                color_done=project.color_done,
                label_todo=project.label_todo,
                label_doing=project.label_doing,
                label_done=project.label_done,
                created_at=project.created_at,
            )
        )
        try:
            self._session.commit()
        except IntegrityError as exc:
            self._session.rollback()
            raise ConflictError("This id is already in use.") from exc
        return project

    def save(self, project: Project) -> Project:
        self._session.execute(
            update(ProjectModel)
            .where(ProjectModel.id == project.id, ProjectModel.owner_id == project.owner_id)
            .values(
                name=project.name,
                color_todo=project.color_todo,
                color_doing=project.color_doing,
                color_done=project.color_done,
                label_todo=project.label_todo,
                label_doing=project.label_doing,
                label_done=project.label_done,
            )
        )
        self._session.commit()
        return project

    def delete(self, *, owner_id: UUID, project_id: UUID) -> None:
        # Tasks go with the project through ON DELETE CASCADE.
        self._session.execute(
            delete(ProjectModel).where(
                ProjectModel.id == project_id, ProjectModel.owner_id == owner_id
            )
        )
        self._session.commit()
