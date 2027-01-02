from __future__ import annotations

from copy import deepcopy
from datetime import UTC, datetime
from uuid import UUID, uuid4

from chiaro.domain.entities import LoginSession, Task, TaskSort, TaskStatus, User
from chiaro.domain.filters import TaskPage, TaskQuery

_MAX_DATETIME = datetime(9999, 12, 31, tzinfo=UTC)
_MIN_DATETIME = datetime(1, 1, 1, tzinfo=UTC)


class InMemoryUserRepository:
    def __init__(self) -> None:
        self._users: dict[UUID, User] = {}

    def get_by_id(self, user_id: UUID) -> User | None:
        user = self._users.get(user_id)
        return deepcopy(user) if user is not None else None

    def get_by_email(self, email: str) -> User | None:
        normalized = email.strip().lower()
        for user in self._users.values():
            if user.email == normalized:
                return deepcopy(user)
        return None

    def add(self, user: User) -> User:
        stored = deepcopy(user)
        self._users[stored.id] = stored
        return deepcopy(stored)

    def save(self, user: User) -> User:
        stored = deepcopy(user)
        self._users[stored.id] = stored
        return deepcopy(stored)

    def count(self) -> int:
        return len(self._users)

    def lock_and_count(self) -> int:
        return len(self._users)

    def mark_seen(self, user_id: UUID, now: datetime) -> None:
        if user_id in self._users:
            self._users[user_id].last_seen_at = now

    def delete(self, user_id: UUID) -> None:
        self._users.pop(user_id, None)

    def delete_inactive(self, *, before: datetime) -> int:
        stale = [user.id for user in self._users.values() if user.last_seen_at < before]
        for user_id in stale:
            self.delete(user_id)
        return len(stale)


class InMemoryTaskRepository:
    def __init__(self) -> None:
        self._tasks: dict[UUID, Task] = {}

    def list_all(self, *, owner_id: UUID) -> list[Task]:
        return [deepcopy(t) for t in self._tasks.values() if t.owner_id == owner_id]

    def lock_and_count(self, *, owner_id: UUID) -> int:
        return len(self.list_all(owner_id=owner_id))

    def get_by_id(self, *, owner_id: UUID, task_id: UUID) -> Task | None:
        task = self._tasks.get(task_id)
        if task is None or task.owner_id != owner_id:
            return None
        return deepcopy(task)

    def get_for_update(self, *, owner_id: UUID, task_id: UUID) -> Task | None:
        return self.get_by_id(owner_id=owner_id, task_id=task_id)

    def list_tasks(self, *, owner_id: UUID, query: TaskQuery) -> TaskPage:
        matching = [
            deepcopy(task)
            for task in self._tasks.values()
            if task.owner_id == owner_id and all(rule.matches(task) for rule in query.rules)
        ]
        matching = self._sort(matching, query.sort)
        total = len(matching)
        offset = (query.page - 1) * query.page_size
        items = matching[offset : offset + query.page_size]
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
        positions = [
            task.position
            for task in self._tasks.values()
            if task.owner_id == owner_id
            and task.status == status
            and not task.is_deleted
            and (project_id is None or task.project_id == project_id)
        ]
        return 0 if not positions else max(positions) + 1

    def list_tags(self, *, owner_id: UUID, project_id: UUID | None = None) -> list[str]:
        tags: set[str] = set()
        for task in self._tasks.values():
            if (
                task.owner_id == owner_id
                and not task.is_deleted
                and (project_id is None or task.project_id == project_id)
            ):
                tags.update(task.tags)
        return sorted(tags)

    def add(self, task: Task, *, completed_at: datetime | None = None) -> Task:
        del completed_at  # Completions are not kept in memory.
        stored = deepcopy(task)
        self._tasks[stored.id] = stored
        return deepcopy(stored)

    def save(
        self,
        task: Task,
        *,
        completed_at: datetime | None = None,
        next_due_at: datetime | None = None,
    ) -> Task:
        del completed_at, next_due_at  # Nor are repetitions.
        stored = deepcopy(task)
        self._tasks[stored.id] = stored
        return deepcopy(stored)

    def delete_permanently(self, *, owner_id: UUID, task_id: UUID) -> bool:
        task = self._tasks.get(task_id)
        if task is None or task.owner_id != owner_id:
            return False
        del self._tasks[task_id]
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
        del completed_at, next_due_at
        moving = self._tasks.get(task_id)
        if moving is None or moving.owner_id != owner_id or moving.is_deleted:
            return None

        source_status = moving.status
        moving.status = target_status

        target_siblings = sorted(
            [
                t
                for t in self._tasks.values()
                if t.owner_id == owner_id
                and t.project_id == moving.project_id
                and t.status == target_status
                and not t.is_deleted
                and t.id != task_id
            ],
            key=lambda t: (t.position, t.created_at),
        )
        clamped_index = min(max(0, target_position), len(target_siblings))
        target_siblings.insert(clamped_index, moving)
        for idx, item in enumerate(target_siblings):
            item.position = idx

        if source_status != target_status:
            source_siblings = sorted(
                [
                    t
                    for t in self._tasks.values()
                    if t.owner_id == owner_id
                    and t.project_id == moving.project_id
                    and t.status == source_status
                    and not t.is_deleted
                    and t.id != task_id
                ],
                key=lambda t: (t.position, t.created_at),
            )
            for idx, item in enumerate(source_siblings):
                item.position = idx

        return deepcopy(moving)

    def _sort(self, tasks: list[Task], sort: TaskSort) -> list[Task]:
        if sort == TaskSort.DUE_ASC:
            return sorted(
                tasks, key=lambda t: (t.due_at is None, t.due_at or _MAX_DATETIME, t.position)
            )
        if sort == TaskSort.DUE_DESC:
            return sorted(
                tasks,
                key=lambda t: (
                    t.due_at is None,
                    -(t.due_at or _MIN_DATETIME).timestamp(),
                    t.position,
                ),
            )
        if sort == TaskSort.CREATED_DESC:
            return sorted(tasks, key=lambda t: t.created_at, reverse=True)
        if sort == TaskSort.TITLE_ASC:
            return sorted(tasks, key=lambda t: (t.title.lower(), t.created_at))
        return sorted(tasks, key=lambda t: (t.position, t.created_at))


class FakeHasher:
    def hash(self, password: str) -> str:
        return f"hashed:{password}"

    def verify(self, password: str, password_hash: str) -> bool:
        return password_hash == f"hashed:{password}"


class FakeSessions:
    def __init__(self) -> None:
        self.active: dict[UUID, UUID] = {}

    def start(self, user_id: UUID) -> UUID:
        session_id = uuid4()
        self.active[session_id] = user_id
        return session_id

    def find_user(self, session_id: UUID) -> UUID | None:
        return self.active.get(session_id)

    def end(self, session_id: UUID) -> None:
        self.active.pop(session_id, None)

    def list_active(self, user_id: UUID) -> list[LoginSession]:
        raise NotImplementedError
