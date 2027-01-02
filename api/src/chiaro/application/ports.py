from __future__ import annotations

from datetime import datetime
from typing import Protocol
from uuid import UUID

from chiaro.domain.activity import FocusSession, TaskCompletion
from chiaro.domain.entities import (
    Device,
    DeviceAccess,
    LoginSession,
    Project,
    Task,
    TaskStatus,
    User,
)
from chiaro.domain.filters import TaskPage, TaskQuery
from chiaro.domain.notes import Note, NoteHead


class TaskReader(Protocol):
    """Read-only port for task queries (Interface Segregation)."""

    def get_by_id(self, *, owner_id: UUID, task_id: UUID) -> Task | None: ...

    def get_for_update(self, *, owner_id: UUID, task_id: UUID) -> Task | None:
        """Like get_by_id, but blocks other changes to the task until the next write."""
        ...

    def list_tasks(self, *, owner_id: UUID, query: TaskQuery) -> TaskPage: ...

    def next_position(
        self, *, owner_id: UUID, status: TaskStatus, project_id: UUID | None = None
    ) -> int: ...

    def list_tags(self, *, owner_id: UUID, project_id: UUID | None = None) -> list[str]: ...

    def list_all(self, *, owner_id: UUID) -> list[Task]:
        """Every task of the owner, trash included."""
        ...

    def lock_and_count(self, *, owner_id: UUID) -> int:
        """Count the owner's tasks, blocking concurrent counts until the next write."""
        ...


class TaskWriter(Protocol):
    """Write-only port for task mutations (Interface Segregation)."""

    def add(self, task: Task, *, completed_at: datetime | None = None) -> Task:
        """`completed_at` is when a task entered DONE, for changes made offline."""
        ...

    def save(
        self,
        task: Task,
        *,
        completed_at: datetime | None = None,
        next_due_at: datetime | None = None,
    ) -> Task:
        """`next_due_at` is when a repeating task that enters DONE comes back."""
        ...

    def delete_permanently(self, *, owner_id: UUID, task_id: UUID) -> bool: ...

    def reorder_column(
        self,
        *,
        owner_id: UUID,
        task_id: UUID,
        target_status: TaskStatus,
        target_position: int,
        completed_at: datetime | None = None,
        next_due_at: datetime | None = None,
    ) -> Task | None: ...


class UserRepository(Protocol):
    def get_by_id(self, user_id: UUID) -> User | None: ...

    def get_by_email(self, email: str) -> User | None: ...

    def add(self, user: User) -> User: ...

    def save(self, user: User) -> User: ...

    def count(self) -> int:
        """Count accounts without holding anyone up."""
        ...

    def lock_and_count(self) -> int:
        """Count accounts, blocking concurrent counts until the next write."""
        ...

    def mark_seen(self, user_id: UUID, now: datetime) -> None: ...

    def delete(self, user_id: UUID) -> None:
        """Remove the account and everything it owns."""
        ...

    def delete_inactive(self, *, before: datetime) -> int: ...


class ProjectRepository(Protocol):
    def list_projects(self, *, owner_id: UUID) -> list[Project]:
        """Oldest first."""
        ...

    def get(self, *, owner_id: UUID, project_id: UUID) -> Project | None: ...

    def lock(self, *, owner_id: UUID) -> None:
        """Serialize changes to the owner's list until the next write."""
        ...

    def add(self, project: Project) -> Project: ...

    def save(self, project: Project) -> Project: ...

    def delete(self, *, owner_id: UUID, project_id: UUID) -> None:
        """Remove the project and its tasks."""
        ...


class ActivityRepository(Protocol):
    def lock_and_count_focus(self, *, owner_id: UUID, start: datetime, end: datetime) -> int:
        """Count sessions in the interval, blocking concurrent counts until the next write."""
        ...

    def add_focus(self, session: FocusSession) -> None:
        """Does nothing when the id is already stored."""
        ...

    def list_focus(
        self, *, owner_id: UUID, since: datetime | None = None, project_id: UUID | None = None
    ) -> list[FocusSession]: ...

    def list_completions(
        self, *, owner_id: UUID, since: datetime | None = None, project_id: UUID | None = None
    ) -> list[TaskCompletion]: ...


class NoteRepository(Protocol):
    def list_heads(self, *, owner_id: UUID) -> list[NoteHead]:
        """Every note of the owner without its strokes, oldest first."""
        ...

    def list_all(self, *, owner_id: UUID) -> list[Note]: ...

    def get(self, *, owner_id: UUID, note_id: UUID) -> Note | None: ...

    def lock_and_count_others(self, *, owner_id: UUID, note_id: UUID) -> int:
        """Count the other notes, blocking concurrent counts until the next write."""
        ...

    def save(self, note: Note) -> None:
        """Adds the note, or replaces the strokes of the one already stored."""
        ...

    def delete(self, *, owner_id: UUID, note_id: UUID) -> None: ...


class PasswordHasher(Protocol):
    def hash(self, password: str) -> str: ...

    def verify(self, password: str, password_hash: str) -> bool: ...


class TokenService(Protocol):
    def create_token(self, *, user_id: UUID, session_id: UUID) -> str: ...

    def read_session_id(self, token: str) -> UUID:
        """Raises UnauthorizedError when the token is expired or was not issued here."""
        ...


class EmailSender(Protocol):
    def send(self, *, to: str, subject: str, text: str) -> None: ...


class PasswordResetRepository(Protocol):
    def add(self, *, user_id: UUID, token_hash: str, expires_at: datetime) -> None: ...

    def redeem(self, *, token_hash: str, password_hash: str) -> str | None:
        """In one transaction: uses up the link, sets the password and ends every session.

        Returns the account's e-mail, or None when the link is unknown, used or expired.
        """
        ...


class SessionRepository(Protocol):
    def start(self, user_id: UUID) -> UUID: ...

    def find_user(self, session_id: UUID) -> UUID | None:
        """The owner, or None when the session has ended or expired."""
        ...

    def end(self, session_id: UUID) -> None: ...

    def list_active(self, user_id: UUID) -> list[LoginSession]: ...


class DeviceSessionRepository(Protocol):
    def connect(self, user_id: UUID) -> DeviceAccess: ...

    def renew(self, key: str) -> DeviceAccess | None:
        """Swaps the key. None when it is unknown, expired or was already swapped.

        A key that was already swapped can only be a copy, so it also ends the device.
        """
        ...

    def confirm(self, session_id: UUID) -> None:
        """The new access arrived: from now on the previous key is worth nothing."""
        ...

    def disconnect(self, session_id: UUID) -> None:
        """Ends the access and the device that owns it."""
        ...

    def list_active(self, user_id: UUID) -> list[Device]: ...
