from __future__ import annotations

from datetime import UTC, datetime
from typing import Any
from uuid import UUID

from sqlalchemy import ColumnElement, and_, delete, func, or_, select, text
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from chiaro.domain.entities import Task, TaskSort, TaskStatus, following_id, utc_now
from chiaro.domain.errors import ConflictError
from chiaro.domain.filters import (
    DeletedStateRule,
    OverdueRule,
    ProjectRule,
    SearchTextRule,
    StatusRule,
    TagRule,
    TaskFilterRule,
    TaskPage,
    TaskQuery,
)
from chiaro.infrastructure.models import NoteModel, TaskCompletionModel, TaskModel


def _in_project(project_id: UUID | None) -> tuple[ColumnElement[bool], ...]:
    return () if project_id is None else (TaskModel.project_id == project_id,)


def _escape_like(value: str) -> str:
    return value.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")


def _to_task(model: TaskModel) -> Task:
    return Task(
        id=model.id,
        owner_id=model.owner_id,
        title=model.title,
        description=model.description,
        status=TaskStatus(model.status),
        position=model.position,
        due_at=model.due_at.astimezone(UTC) if model.due_at is not None else None,
        tags=tuple(model.tags),
        project_id=model.project_id,
        repeat=model.repeat,
        series=model.series,
        reminders=tuple(model.reminders) if model.reminders is not None else None,
        deleted_at=model.deleted_at.astimezone(UTC) if model.deleted_at is not None else None,
        created_at=model.created_at.astimezone(UTC),
        updated_at=model.updated_at.astimezone(UTC),
    )


def _to_task_model(task: Task) -> TaskModel:
    return TaskModel(
        id=task.id,
        owner_id=task.owner_id,
        project_id=task.project_id,
        title=task.title,
        description=task.description,
        status=task.status.value,
        position=task.position,
        due_at=task.due_at,
        tags=list(task.tags),
        repeat=task.repeat,
        series=task.series,
        reminders=list(task.reminders) if task.reminders is not None else None,
        deleted_at=task.deleted_at,
        created_at=task.created_at,
        updated_at=task.updated_at,
    )


class SqlAlchemyTaskRepository:
    def __init__(self, session: Session) -> None:
        self._session = session

    def get_by_id(self, *, owner_id: UUID, task_id: UUID) -> Task | None:
        stmt = select(TaskModel).where(
            TaskModel.id == task_id,
            TaskModel.owner_id == owner_id,
        )
        model = self._session.scalar(stmt)
        return _to_task(model) if model is not None else None

    def get_for_update(self, *, owner_id: UUID, task_id: UUID) -> Task | None:
        # save() writes every field, so a stale read here would undo a concurrent edit.
        # The edit may also give the task a new place, so the board is held as well.
        self._lock_board(owner_id)
        stmt = (
            select(TaskModel)
            .where(TaskModel.id == task_id, TaskModel.owner_id == owner_id)
            .with_for_update()
            .execution_options(populate_existing=True)
        )
        model = self._session.scalar(stmt)
        return _to_task(model) if model is not None else None

    def list_tasks(self, *, owner_id: UUID, query: TaskQuery) -> TaskPage:
        conditions: list[ColumnElement[bool]] = [TaskModel.owner_id == owner_id]
        for rule in query.rules:
            conditions.append(self._translate_rule(rule))

        base_stmt = select(TaskModel).where(*conditions)
        total = self._session.scalar(select(func.count()).select_from(base_stmt.subquery())) or 0

        order_clauses = self._order_clauses(query.sort)
        offset = (query.page - 1) * query.page_size
        rows = self._session.scalars(
            base_stmt.order_by(*order_clauses).offset(offset).limit(query.page_size)
        ).all()

        items = [_to_task(row) for row in rows]
        has_more = offset + len(items) < total
        return TaskPage(
            items=items,
            total=total,
            page=query.page,
            page_size=query.page_size,
            has_more=has_more,
        )

    def next_position(
        self, *, owner_id: UUID, status: TaskStatus, project_id: UUID | None = None
    ) -> int:
        stmt = select(func.max(TaskModel.position)).where(
            TaskModel.owner_id == owner_id,
            TaskModel.status == status.value,
            TaskModel.deleted_at.is_(None),
            *_in_project(project_id),
        )
        current_max = self._session.scalar(stmt)
        return 0 if current_max is None else current_max + 1

    def list_tags(self, *, owner_id: UUID, project_id: UUID | None = None) -> list[str]:
        stmt = select(TaskModel.tags).where(
            TaskModel.owner_id == owner_id,
            TaskModel.deleted_at.is_(None),
            *_in_project(project_id),
        )
        all_tags: set[str] = set()
        for row_tags in self._session.scalars(stmt).all():
            all_tags.update(row_tags)
        return sorted(all_tags)

    def list_all(self, *, owner_id: UUID) -> list[Task]:
        stmt = (
            select(TaskModel)
            .where(TaskModel.owner_id == owner_id)
            .order_by(TaskModel.created_at.asc())
        )
        return [_to_task(row) for row in self._session.scalars(stmt).all()]

    def lock_and_count(self, *, owner_id: UUID) -> int:
        self._lock_board(owner_id)
        stmt = select(func.count()).select_from(TaskModel).where(TaskModel.owner_id == owner_id)
        return self._session.scalar(stmt) or 0

    def _lock_board(self, owner_id: UUID) -> None:
        """Until the transaction ends. Taken before any row lock, so two writes never deadlock."""
        self._session.execute(
            text("SELECT pg_advisory_xact_lock(hashtext(:key))"), {"key": f"tasks|{owner_id}"}
        )

    def add(self, task: Task, *, completed_at: datetime | None = None) -> Task:
        model = _to_task_model(task)
        self._session.add(model)
        try:
            self._track_completion(model, previous=None, completed_at=completed_at)
            self._session.commit()
        except IntegrityError as exc:
            self._session.rollback()
            # The id came from the phone and belongs to a task of someone else.
            raise ConflictError("This id is already in use.") from exc
        return _to_task(model)

    def save(
        self,
        task: Task,
        *,
        completed_at: datetime | None = None,
        next_due_at: datetime | None = None,
    ) -> Task:
        model = self._session.scalar(
            select(TaskModel).where(
                TaskModel.id == task.id,
                TaskModel.owner_id == task.owner_id,
            )
        )
        if model is None:
            return self.add(task, completed_at=completed_at)
        previous_status = model.status
        model.title = task.title
        model.description = task.description
        model.status = task.status.value
        model.position = task.position
        model.due_at = task.due_at
        model.tags = list(task.tags)
        model.repeat = task.repeat
        model.reminders = list(task.reminders) if task.reminders is not None else None
        model.deleted_at = task.deleted_at
        model.updated_at = task.updated_at
        self._track_completion(model, previous=previous_status, completed_at=completed_at)
        self._pass_on(model, previous=previous_status, next_due_at=next_due_at)
        self._session.commit()
        return _to_task(model)

    def delete_permanently(self, *, owner_id: UUID, task_id: UUID) -> bool:
        model = self._session.scalar(
            select(TaskModel).where(
                TaskModel.id == task_id,
                TaskModel.owner_id == owner_id,
            )
        )
        if model is None:
            return False
        self._session.delete(model)
        self._session.commit()
        return True

    def reorder_column(
        self,
        *,
        owner_id: UUID,
        task_id: UUID,
        target_status: TaskStatus,
        target_position: int,
        completed_at: datetime | None = None,
        next_due_at: datetime | None = None,
    ) -> Task | None:
        # Every place in the columns is rewritten from this read: another move must wait.
        self._lock_board(owner_id)
        moving = self._session.scalar(
            select(TaskModel).where(
                TaskModel.id == task_id,
                TaskModel.owner_id == owner_id,
                TaskModel.deleted_at.is_(None),
            )
        )
        if moving is None:
            return None

        source_status = moving.status
        moving.status = target_status.value

        target_siblings = list(
            self._session.scalars(
                select(TaskModel)
                .where(
                    TaskModel.owner_id == owner_id,
                    TaskModel.status == target_status.value,
                    TaskModel.deleted_at.is_(None),
                    TaskModel.id != task_id,
                    *_in_project(moving.project_id),
                )
                .order_by(TaskModel.position.asc(), TaskModel.created_at.asc())
            ).all()
        )
        clamped_index = min(max(0, target_position), len(target_siblings))
        target_siblings.insert(clamped_index, moving)
        for idx, item in enumerate(target_siblings):
            item.position = idx

        if source_status != target_status.value:
            source_siblings = list(
                self._session.scalars(
                    select(TaskModel)
                    .where(
                        TaskModel.owner_id == owner_id,
                        TaskModel.status == source_status,
                        TaskModel.deleted_at.is_(None),
                        TaskModel.id != task_id,
                        *_in_project(moving.project_id),
                    )
                    .order_by(TaskModel.position.asc(), TaskModel.created_at.asc())
                ).all()
            )
            for idx, item in enumerate(source_siblings):
                item.position = idx

        self._track_completion(moving, previous=source_status, completed_at=completed_at)
        self._pass_on(moving, previous=source_status, next_due_at=next_due_at)
        self._session.commit()
        return _to_task(moving)

    def _track_completion(
        self, model: TaskModel, *, previous: str | None, completed_at: datetime | None = None
    ) -> None:
        """Entering DONE records the moment; leaving it takes the record back."""
        if model.status == previous:
            return
        if model.status == TaskStatus.DONE.value:
            self._session.execute(
                insert(TaskCompletionModel)
                .values(
                    task_id=model.id,
                    owner_id=model.owner_id,
                    project_id=model.project_id,
                    completed_at=completed_at or utc_now(),
                )
                .on_conflict_do_nothing()
            )
        elif previous == TaskStatus.DONE.value:
            self._session.execute(
                delete(TaskCompletionModel).where(TaskCompletionModel.task_id == model.id)
            )

    def _pass_on(self, model: TaskModel, *, previous: str, next_due_at: datetime | None) -> None:
        """A repeating task that enters DONE leaves the next one in its place."""
        done = TaskStatus.DONE.value
        if next_due_at is None or model.repeat is None or model.status != done or previous == done:
            return
        task = _to_task(model)
        following = task.pass_on(next_due_at)
        model.repeat = task.repeat
        model.series = task.series
        # Only the latest completed one stays, or a daily task would fill the board. The
        # history in Performance does not depend on it.
        self._session.execute(
            delete(TaskModel).where(
                TaskModel.owner_id == model.owner_id,
                TaskModel.series == task.series,
                TaskModel.status == done,
                TaskModel.deleted_at.is_(None),
                TaskModel.id != model.id,
            )
        )
        if self._session.get(TaskModel, following.id) is None:
            following.position = self.next_position(
                owner_id=following.owner_id,
                status=following.status,
                project_id=following.project_id,
            )
            self._session.add(_to_task_model(following))
            self._session.flush()  # The notes point to this row.
            for note in self._session.scalars(
                select(NoteModel).where(NoteModel.task_id == model.id)
            ).all():
                # The phone copies them with the same ids.
                self._session.execute(
                    insert(NoteModel)
                    .values(
                        id=following_id(note.id),
                        owner_id=note.owner_id,
                        task_id=following.id,
                        version=note.version,
                        strokes=note.strokes,
                        created_at=note.created_at,
                    )
                    .on_conflict_do_nothing()
                )

    def _translate_rule(self, rule: TaskFilterRule) -> ColumnElement[bool]:
        match rule:
            case DeletedStateRule(only_deleted=only_deleted):
                if only_deleted:
                    return TaskModel.deleted_at.is_not(None)
                return TaskModel.deleted_at.is_(None)
            case ProjectRule(project_id=project_id):
                return TaskModel.project_id == project_id
            case StatusRule(status=status):
                return TaskModel.status == status.value
            case SearchTextRule(query=query):
                pattern = f"%{_escape_like(query.strip())}%"
                return or_(
                    TaskModel.title.ilike(pattern, escape="\\"),
                    TaskModel.description.ilike(pattern, escape="\\"),
                    func.array_to_string(TaskModel.tags, " ").ilike(pattern, escape="\\"),
                )
            case TagRule(tag=tag):
                normalized = tag.strip().lower()
                return func.array_position(TaskModel.tags, normalized).is_not(None)
            case OverdueRule(reference=reference):
                return and_(
                    TaskModel.due_at.is_not(None),
                    TaskModel.due_at < reference,
                    TaskModel.status != TaskStatus.DONE.value,
                    TaskModel.deleted_at.is_(None),
                )
            case _:
                raise TypeError(f"Unsupported filter rule: {type(rule).__name__}")

    def _order_clauses(self, sort: TaskSort) -> tuple[Any, ...]:
        if sort == TaskSort.DUE_ASC:
            return (TaskModel.due_at.asc().nulls_last(), TaskModel.position.asc())
        if sort == TaskSort.DUE_DESC:
            return (TaskModel.due_at.desc().nulls_last(), TaskModel.position.asc())
        if sort == TaskSort.CREATED_DESC:
            return (TaskModel.created_at.desc(),)
        if sort == TaskSort.TITLE_ASC:
            return (func.lower(TaskModel.title).asc(), TaskModel.created_at.asc())
        return (TaskModel.position.asc(), TaskModel.created_at.asc())
