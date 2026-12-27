from __future__ import annotations

from typing import Protocol
from uuid import UUID

from chiaro.domain.entities import Task, TaskStatus, User
from chiaro.domain.filters import TaskPage, TaskQuery


class TaskReader(Protocol):
    """Read-only port for task queries (Interface Segregation)."""

    def get_by_id(self, *, owner_id: UUID, task_id: UUID) -> Task | None: ...

    def list_tasks(self, *, owner_id: UUID, query: TaskQuery) -> TaskPage: ...

    def next_position(self, *, owner_id: UUID, status: TaskStatus) -> int: ...

    def list_tags(self, *, owner_id: UUID) -> list[str]: ...


class TaskWriter(Protocol):
    """Write-only port for task mutations (Interface Segregation)."""

    def add(self, task: Task) -> Task: ...

    def save(self, task: Task) -> Task: ...

    def delete_permanently(self, *, owner_id: UUID, task_id: UUID) -> bool: ...

    def reorder_column(
        self,
        *,
        owner_id: UUID,
        task_id: UUID,
        target_status: TaskStatus,
        target_position: int,
    ) -> Task | None: ...


class UserRepository(Protocol):
    def get_by_id(self, user_id: UUID) -> User | None: ...

    def get_by_email(self, email: str) -> User | None: ...

    def add(self, user: User) -> User: ...

    def save(self, user: User) -> User: ...


class PasswordHasher(Protocol):
    def hash(self, password: str) -> str: ...

    def verify(self, password: str, password_hash: str) -> bool: ...


class TokenService(Protocol):
    def create_token(self, user_id: UUID) -> str: ...

    def verify_token(self, token: str) -> UUID: ...
