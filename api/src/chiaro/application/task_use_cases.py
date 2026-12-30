from __future__ import annotations

from datetime import datetime
from uuid import UUID

from chiaro.application.ports import TaskReader, TaskWriter
from chiaro.domain.entities import Task, TaskSort, TaskStatus, utc_now
from chiaro.domain.errors import ConflictError, NotFoundError, ValidationError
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

DEFAULT_MAX_TASKS = 100


def _done_at(completed_at: datetime | None) -> datetime | None:
    """A phone with the clock ahead must not record a completion in the future."""
    return None if completed_at is None else min(completed_at, utc_now())


def _ensure_room(reader: TaskReader, owner_id: UUID, max_tasks: int) -> None:
    if reader.lock_and_count(owner_id=owner_id) >= max_tasks:
        raise ConflictError("Task limit reached.", code="task_limit_reached")


class CreateTask:
    def __init__(
        self, reader: TaskReader, writer: TaskWriter, max_tasks: int = DEFAULT_MAX_TASKS
    ) -> None:
        self._reader = reader
        self._writer = writer
        self._max_tasks = max_tasks

    def execute(
        self,
        *,
        owner_id: UUID,
        title: str,
        description: str | None = None,
        status: TaskStatus = TaskStatus.TODO,
        due_at: datetime | None = None,
        tags: list[str] | tuple[str, ...] = (),
        project_id: UUID | None = None,
        task_id: UUID | None = None,
        completed_at: datetime | None = None,
        repeat: str | None = None,
        reminders: list[int] | None = None,
    ) -> Task:
        """With a `task_id`, sending the same task again returns the one already stored."""
        count = self._reader.lock_and_count(owner_id=owner_id)
        if task_id is not None:
            stored = self._reader.get_by_id(owner_id=owner_id, task_id=task_id)
            if stored is not None:
                return stored
        if count >= self._max_tasks:
            raise ConflictError("Task limit reached.", code="task_limit_reached")
        position = self._reader.next_position(
            owner_id=owner_id, status=status, project_id=project_id
        )
        task = Task.create(
            owner_id=owner_id,
            title=title,
            description=description,
            status=status,
            position=position,
            due_at=due_at,
            tags=tags,
            project_id=project_id,
            id=task_id,
            repeat=repeat,
            reminders=reminders,
        )
        return self._writer.add(task, completed_at=_done_at(completed_at))


class GetTask:
    def __init__(self, reader: TaskReader) -> None:
        self._reader = reader

    def execute(self, *, owner_id: UUID, task_id: UUID) -> Task:
        task = self._reader.get_by_id(owner_id=owner_id, task_id=task_id)
        if task is None:
            raise NotFoundError("Task not found.", code="task_not_found")
        return task


class ListTasks:
    def __init__(self, reader: TaskReader) -> None:
        self._reader = reader

    def execute(
        self,
        *,
        owner_id: UUID,
        status: TaskStatus | None = None,
        search: str | None = None,
        tag: str | None = None,
        overdue: bool = False,
        only_deleted: bool = False,
        sort: TaskSort = TaskSort.POSITION,
        page: int = 1,
        page_size: int = 50,
        project_id: UUID | None = None,
    ) -> TaskPage:
        if page < 1:
            raise ValidationError("Page must be greater than or equal to 1.", code="invalid_page")
        if page_size < 1 or page_size > 100:
            raise ValidationError(
                "Page size must be between 1 and 100.",
                code="invalid_page_size",
            )

        rules: list[TaskFilterRule] = [DeletedStateRule(only_deleted=only_deleted)]
        if project_id is not None:
            rules.append(ProjectRule(project_id=project_id))
        if status is not None:
            rules.append(StatusRule(status=status))
        if search and search.strip():
            rules.append(SearchTextRule(query=search))
        if tag and tag.strip():
            rules.append(TagRule(tag=tag))
        if overdue and not only_deleted:
            rules.append(OverdueRule())

        query = TaskQuery(
            rules=tuple(rules),
            sort=sort,
            page=page,
            page_size=page_size,
        )
        return self._reader.list_tasks(owner_id=owner_id, query=query)


class ListTags:
    def __init__(self, reader: TaskReader) -> None:
        self._reader = reader

    def execute(self, *, owner_id: UUID, project_id: UUID | None = None) -> list[str]:
        return self._reader.list_tags(owner_id=owner_id, project_id=project_id)


class UpdateTask:
    def __init__(self, reader: TaskReader, writer: TaskWriter) -> None:
        self._reader = reader
        self._writer = writer

    def execute(
        self,
        *,
        owner_id: UUID,
        task_id: UUID,
        title: str | None = None,
        description: str | None = None,
        status: TaskStatus | None = None,
        due_at: datetime | None = None,
        clear_due_at: bool = False,
        tags: list[str] | tuple[str, ...] | None = None,
        completed_at: datetime | None = None,
        repeat: str | None = None,
        clear_repeat: bool = False,
        reminders: list[int] | None = None,
        clear_reminders: bool = False,
        next_due_at: datetime | None = None,
    ) -> Task:
        task = self._reader.get_for_update(owner_id=owner_id, task_id=task_id)
        if task is None or task.is_deleted:
            raise NotFoundError("Task not found.", code="task_not_found")
        previous_status = task.status
        task.update(
            title=title,
            description=description,
            status=status,
            due_at=due_at,
            clear_due_at=clear_due_at,
            tags=tags,
            repeat=repeat,
            clear_repeat=clear_repeat,
            reminders=reminders,
            clear_reminders=clear_reminders,
        )
        if status is not None and status != previous_status:
            task.position = self._reader.next_position(
                owner_id=owner_id, status=status, project_id=task.project_id
            )
        return self._writer.save(task, completed_at=_done_at(completed_at), next_due_at=next_due_at)


class MoveTask:
    def __init__(self, writer: TaskWriter) -> None:
        self._writer = writer

    def execute(
        self,
        *,
        owner_id: UUID,
        task_id: UUID,
        target_status: TaskStatus,
        target_position: int,
        completed_at: datetime | None = None,
        next_due_at: datetime | None = None,
    ) -> Task:
        if target_position < 0:
            raise ValidationError("Task position cannot be negative.", code="invalid_position")
        moved = self._writer.reorder_column(
            owner_id=owner_id,
            task_id=task_id,
            target_status=target_status,
            target_position=target_position,
            completed_at=_done_at(completed_at),
            next_due_at=next_due_at,
        )
        if moved is None:
            raise NotFoundError("Task not found.", code="task_not_found")
        return moved


class DuplicateTask:
    def __init__(
        self, reader: TaskReader, writer: TaskWriter, max_tasks: int = DEFAULT_MAX_TASKS
    ) -> None:
        self._reader = reader
        self._writer = writer
        self._max_tasks = max_tasks

    def execute(self, *, owner_id: UUID, task_id: UUID) -> Task:
        original = self._reader.get_by_id(owner_id=owner_id, task_id=task_id)
        if original is None or original.is_deleted:
            raise NotFoundError("Task not found.", code="task_not_found")
        _ensure_room(self._reader, owner_id, self._max_tasks)
        position = self._reader.next_position(
            owner_id=owner_id, status=original.status, project_id=original.project_id
        )
        copy = original.duplicate(position=position)
        return self._writer.add(copy)


class DeleteTask:
    def __init__(self, reader: TaskReader, writer: TaskWriter) -> None:
        self._reader = reader
        self._writer = writer

    def execute(self, *, owner_id: UUID, task_id: UUID) -> Task:
        task = self._reader.get_for_update(owner_id=owner_id, task_id=task_id)
        if task is None or task.is_deleted:
            raise NotFoundError("Task not found.", code="task_not_found")
        task.soft_delete()
        return self._writer.save(task)


class RestoreTask:
    def __init__(self, reader: TaskReader, writer: TaskWriter) -> None:
        self._reader = reader
        self._writer = writer

    def execute(self, *, owner_id: UUID, task_id: UUID) -> Task:
        task = self._reader.get_for_update(owner_id=owner_id, task_id=task_id)
        if task is None or not task.is_deleted:
            raise NotFoundError("Task not found in trash.", code="task_not_in_trash")
        task.restore()
        task.position = self._reader.next_position(
            owner_id=owner_id, status=task.status, project_id=task.project_id
        )
        return self._writer.save(task)


class PurgeTask:
    def __init__(self, writer: TaskWriter) -> None:
        self._writer = writer

    def execute(self, *, owner_id: UUID, task_id: UUID) -> None:
        deleted = self._writer.delete_permanently(owner_id=owner_id, task_id=task_id)
        if not deleted:
            raise NotFoundError("Task not found.", code="task_not_found")
