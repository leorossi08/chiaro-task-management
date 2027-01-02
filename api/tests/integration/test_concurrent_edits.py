from __future__ import annotations

import time
from collections.abc import Callable, Generator
from concurrent.futures import Future, ThreadPoolExecutor
from datetime import datetime
from uuid import UUID

import pytest
from sqlalchemy import Engine, select, text
from sqlalchemy.orm import Session
from tests.conftest import seed_pg_user

from chiaro.application.task_use_cases import DeleteTask, MoveTask, RestoreTask, UpdateTask
from chiaro.domain.entities import Task, TaskStatus
from chiaro.domain.errors import NotFoundError
from chiaro.infrastructure.db import create_session_factory
from chiaro.infrastructure.models import TaskModel
from chiaro.infrastructure.repositories import SqlAlchemyTaskRepository

Edit = Callable[[SqlAlchemyTaskRepository, UUID, UUID], Task]


def _rename(repo: SqlAlchemyTaskRepository, owner_id: UUID, task_id: UUID) -> Task:
    return UpdateTask(repo, repo).execute(owner_id=owner_id, task_id=task_id, title="Novo título")


def _describe(repo: SqlAlchemyTaskRepository, owner_id: UUID, task_id: UUID) -> Task:
    return UpdateTask(repo, repo).execute(
        owner_id=owner_id, task_id=task_id, description="Nova descrição"
    )


def _delete(repo: SqlAlchemyTaskRepository, owner_id: UUID, task_id: UUID) -> Task:
    return DeleteTask(repo, repo).execute(owner_id=owner_id, task_id=task_id)


def _restore(repo: SqlAlchemyTaskRepository, owner_id: UUID, task_id: UUID) -> Task:
    return RestoreTask(repo, repo).execute(owner_id=owner_id, task_id=task_id)


class _InterruptedRepository(SqlAlchemyTaskRepository):
    """Runs a callback between the read and the write of the first edit."""

    def __init__(self, session: Session, on_save: Callable[[], None]) -> None:
        super().__init__(session)
        self._on_save = on_save

    def save(
        self,
        task: Task,
        *,
        completed_at: datetime | None = None,
        next_due_at: datetime | None = None,
    ) -> Task:
        self._on_save()
        return super().save(task, completed_at=completed_at, next_due_at=next_due_at)


class _Race:
    def __init__(self, engine: Engine, pool: ThreadPoolExecutor) -> None:
        self._engine = engine
        self._sessions = create_session_factory(engine)
        self._pool = pool

    def run(self, first: Edit, second: Edit, owner_id: UUID, task_id: UUID) -> Future[Task]:
        """Start `second` after `first` has read the task but before it writes."""
        started: list[Future[Task]] = []

        def interrupt() -> None:
            future = self._pool.submit(self._run_alone, second, owner_id, task_id)
            started.append(future)
            self._wait_until_done_or_blocked(future)

        with self._sessions() as session:
            first(_InterruptedRepository(session, interrupt), owner_id, task_id)
        started[0].exception(timeout=10)
        return started[0]

    def _run_alone(self, edit: Edit, owner_id: UUID, task_id: UUID) -> Task:
        with self._sessions() as session:
            return edit(SqlAlchemyTaskRepository(session), owner_id, task_id)

    def _wait_until_done_or_blocked(self, future: Future[Task]) -> None:
        blocked = text(
            "SELECT count(*) FROM pg_stat_activity"
            " WHERE datname = current_database() AND wait_event_type = 'Lock'"
        )
        deadline = time.monotonic() + 10
        with self._engine.connect().execution_options(isolation_level="AUTOCOMMIT") as conn:
            while not future.done() and not conn.scalar(blocked):
                assert time.monotonic() < deadline, "second edit neither finished nor blocked"
                time.sleep(0.01)


@pytest.fixture()
def race(pg_engine: Engine) -> Generator[_Race, None, None]:
    with ThreadPoolExecutor(max_workers=1) as pool:
        yield _Race(pg_engine, pool)


def _seed_task(session: Session) -> Task:
    owner_id = seed_pg_user(session)
    return SqlAlchemyTaskRepository(session).add(Task.create(owner_id=owner_id, title="Original"))


def _reload(session: Session, task: Task) -> Task:
    session.expire_all()
    stored = SqlAlchemyTaskRepository(session).get_by_id(owner_id=task.owner_id, task_id=task.id)
    assert stored is not None
    return stored


def test_simultaneous_edits_of_different_fields_are_both_kept(
    race: _Race, pg_session: Session
) -> None:
    task = _seed_task(pg_session)

    race.run(_rename, _describe, task.owner_id, task.id).result()

    stored = _reload(pg_session, task)
    assert (stored.title, stored.description) == ("Novo título", "Nova descrição")


def test_edit_waiting_for_a_delete_sees_the_task_as_deleted(
    race: _Race, pg_session: Session
) -> None:
    task = _seed_task(pg_session)

    second = race.run(_delete, _describe, task.owner_id, task.id)

    assert isinstance(second.exception(), NotFoundError)
    assert _reload(pg_session, task).is_deleted


def test_edit_waiting_for_a_restore_is_applied(race: _Race, pg_session: Session) -> None:
    task = _seed_task(pg_session)
    _delete(SqlAlchemyTaskRepository(pg_session), task.owner_id, task.id)

    race.run(_restore, _describe, task.owner_id, task.id).result()

    stored = _reload(pg_session, task)
    assert not stored.is_deleted
    assert stored.description == "Nova descrição"


class _InterruptedMove(SqlAlchemyTaskRepository):
    """Runs a callback after the move has read the columns, before it writes them."""

    def __init__(self, session: Session, on_write: Callable[[], None]) -> None:
        super().__init__(session)
        self._on_write = on_write

    def _track_completion(
        self, model: TaskModel, *, previous: str | None, completed_at: datetime | None = None
    ) -> None:
        self._on_write()
        super()._track_completion(model, previous=previous, completed_at=completed_at)


def _move(task_id: UUID, status: TaskStatus, position: int) -> Edit:
    def edit(repo: SqlAlchemyTaskRepository, owner_id: UUID, _task_id: UUID) -> Task:
        return MoveTask(repo).execute(
            owner_id=owner_id, task_id=task_id, target_status=status, target_position=position
        )

    return edit


def _race_move(race: _Race, first: Edit, second: Edit, owner_id: UUID) -> Future[Task]:
    """Start `second` while the move `first` holds a stale read of the board."""
    started: list[Future[Task]] = []

    def interrupt() -> None:
        if started:
            return
        future = race._pool.submit(race._run_alone, second, owner_id, owner_id)
        started.append(future)
        race._wait_until_done_or_blocked(future)

    with race._sessions() as session:
        first(_InterruptedMove(session, interrupt), owner_id, owner_id)
    started[0].exception(timeout=10)
    return started[0]


def _board(session: Session, owner_id: UUID, status: TaskStatus) -> list[tuple[str, int]]:
    session.expire_all()
    rows = session.scalars(
        select(TaskModel)
        .where(TaskModel.owner_id == owner_id, TaskModel.status == status.value)
        .order_by(TaskModel.position, TaskModel.created_at)
    ).all()
    return [(row.title, row.position) for row in rows]


def _seed_column(session: Session, titles: str) -> tuple[UUID, dict[str, Task]]:
    owner_id = seed_pg_user(session)
    repo = SqlAlchemyTaskRepository(session)
    tasks = {}
    for position, title in enumerate(titles):
        tasks[title] = repo.add(Task.create(owner_id=owner_id, title=title, position=position))
    return owner_id, tasks


def test_two_simultaneous_moves_in_a_column_are_both_kept(race: _Race, pg_session: Session) -> None:
    owner_id, tasks = _seed_column(pg_session, "ABCD")

    second = _race_move(
        race,
        _move(tasks["D"].id, TaskStatus.TODO, 0),
        _move(tasks["A"].id, TaskStatus.TODO, 3),
        owner_id,
    )
    second.result()

    # One after the other: D goes to the top, then A to the end.
    assert _board(pg_session, owner_id, TaskStatus.TODO) == [
        ("D", 0),
        ("B", 1),
        ("C", 2),
        ("A", 3),
    ]


def test_a_status_change_and_a_move_into_the_same_column_get_different_places(
    race: _Race, pg_session: Session
) -> None:
    owner_id, _ = _seed_column(pg_session, "AB")
    repo = SqlAlchemyTaskRepository(pg_session)
    x = repo.add(Task.create(owner_id=owner_id, title="X", status=TaskStatus.DOING))
    y = repo.add(Task.create(owner_id=owner_id, title="Y", status=TaskStatus.DOING, position=1))

    def to_todo(repo: SqlAlchemyTaskRepository, owner: UUID, _task_id: UUID) -> Task:
        return UpdateTask(repo, repo).execute(owner_id=owner, task_id=x.id, status=TaskStatus.TODO)

    race.run(to_todo, _move(y.id, TaskStatus.TODO, 99), owner_id, x.id).result()

    positions = [position for _, position in _board(pg_session, owner_id, TaskStatus.TODO)]
    assert sorted(positions) == [0, 1, 2, 3]
