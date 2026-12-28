from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime
from typing import Protocol
from uuid import UUID

from chiaro.domain.entities import Task, TaskSort, TaskStatus, utc_now


class TaskFilterRule(Protocol):
    """Open/Closed specification rule: new filters are added as new rule classes."""

    def matches(self, task: Task) -> bool: ...


@dataclass(frozen=True)
class DeletedStateRule:
    only_deleted: bool = False

    def matches(self, task: Task) -> bool:
        return task.is_deleted if self.only_deleted else not task.is_deleted


@dataclass(frozen=True)
class ProjectRule:
    project_id: UUID

    def matches(self, task: Task) -> bool:
        return task.project_id == self.project_id


@dataclass(frozen=True)
class StatusRule:
    status: TaskStatus

    def matches(self, task: Task) -> bool:
        return task.status == self.status


@dataclass(frozen=True)
class SearchTextRule:
    query: str

    def matches(self, task: Task) -> bool:
        needle = self.query.strip().lower()
        if not needle:
            return True
        return (
            needle in task.title.lower()
            or needle in task.description.lower()
            or any(needle in tag for tag in task.tags)
        )


@dataclass(frozen=True)
class TagRule:
    tag: str

    def matches(self, task: Task) -> bool:
        needle = self.tag.strip().lower()
        return not needle or needle in task.tags


@dataclass(frozen=True)
class OverdueRule:
    reference: datetime = field(default_factory=utc_now)

    def matches(self, task: Task) -> bool:
        return task.is_overdue(self.reference)


@dataclass(frozen=True)
class TaskQuery:
    rules: tuple[TaskFilterRule, ...] = field(default_factory=tuple)
    sort: TaskSort = TaskSort.POSITION
    page: int = 1
    page_size: int = 50


@dataclass(frozen=True)
class TaskPage:
    items: list[Task]
    total: int
    page: int
    page_size: int
    has_more: bool
