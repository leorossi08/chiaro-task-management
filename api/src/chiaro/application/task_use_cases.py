from __future__ import annotations

from datetime import datetime
from uuid import UUID

from chiaro.application.ports import TaskReader, TaskWriter
from chiaro.domain.entities import Task, TaskSort, TaskStatus
from chiaro.domain.errors import NotFoundError, ValidationError
from chiaro.domain.filters import (
    DeletedStateRule,
    OverdueRule,
    SearchTextRule,
    StatusRule,
    TagRule,
    TaskFilterRule,
    TaskPage,
    TaskQuery,
)


class CreateTask:
    def __init__(self, reader: TaskReader, writer: TaskWriter) -> None:
        self._reader = reader
        self._writer = writer

    def execute(
        self,
        *,
        owner_id: UUID,
        title: str,
        description: str | None = None,
        status: TaskStatus = TaskStatus.TODO,
        due_at: datetime | None = None,
        tags: list[str] | tuple[str, ...] = (),
    ) -> Task:
        position = self._reader.next_position(owner_id=owner_id, status=status)
        task = Task.create(
            owner_id=owner_id,
            title=title,
            description=description,
            status=status,
            position=position,
            due_at=due_at,
            tags=tags,
        )
        return self._writer.add(task)


class GetTask:
    def __init__(self, reader: TaskReader) -> None:
        self._reader = reader

    def execute(self, *, owner_id: UUID, task_id: UUID) -> Task:
        task = self._reader.get_by_id(owner_id=owner_id, task_id=task_id)
        if task is None:
            raise NotFoundError("Tarefa não encontrada.")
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
    ) -> TaskPage:
        if page < 1:
            raise ValidationError("A página deve ser maior ou igual a 1.")
        if page_size < 1 or page_size > 100:
            raise ValidationError("O tamanho da página deve estar entre 1 e 100.")

        rules: list[TaskFilterRule] = [DeletedStateRule(only_deleted=only_deleted)]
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

    def execute(self, *, owner_id: UUID) -> list[str]:
        return self._reader.list_tags(owner_id=owner_id)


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
    ) -> Task:
        task = self._reader.get_by_id(owner_id=owner_id, task_id=task_id)
        if task is None or task.is_deleted:
            raise NotFoundError("Tarefa não encontrada.")
        previous_status = task.status
        task.update(
            title=title,
            description=description,
            status=status,
            due_at=due_at,
            clear_due_at=clear_due_at,
            tags=tags,
        )
        if status is not None and status != previous_status:
            task.position = self._reader.next_position(owner_id=owner_id, status=status)
        return self._writer.save(task)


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
    ) -> Task:
        if target_position < 0:
            raise ValidationError("A posição da tarefa não pode ser negativa.")
        moved = self._writer.reorder_column(
            owner_id=owner_id,
            task_id=task_id,
            target_status=target_status,
            target_position=target_position,
        )
        if moved is None:
            raise NotFoundError("Tarefa não encontrada.")
        return moved


class DuplicateTask:
    def __init__(self, reader: TaskReader, writer: TaskWriter) -> None:
        self._reader = reader
        self._writer = writer

    def execute(self, *, owner_id: UUID, task_id: UUID) -> Task:
        original = self._reader.get_by_id(owner_id=owner_id, task_id=task_id)
        if original is None or original.is_deleted:
            raise NotFoundError("Tarefa não encontrada.")
        position = self._reader.next_position(owner_id=owner_id, status=original.status)
        copy = original.duplicate(position=position)
        return self._writer.add(copy)


class DeleteTask:
    def __init__(self, reader: TaskReader, writer: TaskWriter) -> None:
        self._reader = reader
        self._writer = writer

    def execute(self, *, owner_id: UUID, task_id: UUID) -> Task:
        task = self._reader.get_by_id(owner_id=owner_id, task_id=task_id)
        if task is None or task.is_deleted:
            raise NotFoundError("Tarefa não encontrada.")
        task.soft_delete()
        return self._writer.save(task)


class RestoreTask:
    def __init__(self, reader: TaskReader, writer: TaskWriter) -> None:
        self._reader = reader
        self._writer = writer

    def execute(self, *, owner_id: UUID, task_id: UUID) -> Task:
        task = self._reader.get_by_id(owner_id=owner_id, task_id=task_id)
        if task is None or not task.is_deleted:
            raise NotFoundError("Tarefa não encontrada na lixeira.")
        task.restore()
        task.position = self._reader.next_position(owner_id=owner_id, status=task.status)
        return self._writer.save(task)


class PurgeTask:
    def __init__(self, writer: TaskWriter) -> None:
        self._writer = writer

    def execute(self, *, owner_id: UUID, task_id: UUID) -> None:
        deleted = self._writer.delete_permanently(owner_id=owner_id, task_id=task_id)
        if not deleted:
            raise NotFoundError("Tarefa não encontrada.")
