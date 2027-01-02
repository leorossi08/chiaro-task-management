from __future__ import annotations

from datetime import UTC, datetime, timedelta
from typing import Protocol
from uuid import UUID, uuid4

import pytest
from sqlalchemy.orm import Session
from tests.conftest import seed_pg_user

from chiaro.application.ports import TaskReader, TaskWriter
from chiaro.domain.entities import Task, TaskSort, TaskStatus
from chiaro.domain.filters import (
    DeletedStateRule,
    OverdueRule,
    SearchTextRule,
    StatusRule,
    TagRule,
    TaskQuery,
)
from chiaro.infrastructure.in_memory import InMemoryTaskRepository
from chiaro.infrastructure.repositories import SqlAlchemyTaskRepository


class TaskRepo(TaskReader, TaskWriter, Protocol):
    pass


@pytest.fixture(params=["memory", "postgres"])
def repo_and_owners(
    request: pytest.FixtureRequest,
    pg_session: Session,
) -> tuple[TaskRepo, UUID, UUID]:
    if request.param == "memory":
        return InMemoryTaskRepository(), uuid4(), uuid4()
    owner_a = seed_pg_user(pg_session, "a@chiaro.app")
    owner_b = seed_pg_user(pg_session, "b@chiaro.app")
    return SqlAlchemyTaskRepository(pg_session), owner_a, owner_b


def test_liskov_crud_filtering_sorting_and_pagination(
    repo_and_owners: tuple[TaskRepo, UUID, UUID],
) -> None:
    repo, owner_a, owner_b = repo_and_owners
    now = datetime.now(UTC)

    t1 = repo.add(
        Task.create(
            owner_id=owner_a,
            title="Escrever README",
            description="Documentação inicial",
            status=TaskStatus.TODO,
            position=0,
            due_at=now + timedelta(days=1),
            tags=["docs"],
        )
    )
    t2 = repo.add(
        Task.create(
            owner_id=owner_a,
            title="Corrigir login",
            description="Cookie HttpOnly",
            status=TaskStatus.TODO,
            position=1,
            due_at=now - timedelta(hours=3),
            tags=["api", "auth"],
        )
    )
    t3 = repo.add(
        Task.create(
            owner_id=owner_a,
            title="Configurar CI",
            status=TaskStatus.DONE,
            position=0,
            tags=["devops"],
        )
    )
    # Foreign task must never leak
    repo.add(Task.create(owner_id=owner_b, title="Tarefa alheia", tags=["docs"]))

    # Owner isolation
    assert repo.get_by_id(owner_id=owner_b, task_id=t1.id) is None
    assert repo.get_by_id(owner_id=owner_a, task_id=t1.id) is not None
    assert repo.get_for_update(owner_id=owner_b, task_id=t1.id) is None
    assert repo.get_for_update(owner_id=owner_a, task_id=t1.id) == t1

    # Search + Tag + Overdue + Status rules
    overdue_page = repo.list_tasks(
        owner_id=owner_a,
        query=TaskQuery(rules=(DeletedStateRule(False), OverdueRule(reference=now))),
    )
    assert [t.id for t in overdue_page.items] == [t2.id]

    tag_page = repo.list_tasks(
        owner_id=owner_a,
        query=TaskQuery(rules=(DeletedStateRule(False), TagRule("api"))),
    )
    assert [t.id for t in tag_page.items] == [t2.id]

    search_page = repo.list_tasks(
        owner_id=owner_a,
        query=TaskQuery(rules=(DeletedStateRule(False), SearchTextRule("readme"))),
    )
    assert [t.id for t in search_page.items] == [t1.id]

    # Sorting by title + pagination
    page1 = repo.list_tasks(
        owner_id=owner_a,
        query=TaskQuery(
            rules=(DeletedStateRule(False),),
            sort=TaskSort.TITLE_ASC,
            page=1,
            page_size=2,
        ),
    )
    assert page1.total == 3
    assert page1.has_more is True
    assert [t.title for t in page1.items] == ["Configurar CI", "Corrigir login"]

    # Tags list
    assert repo.list_tags(owner_id=owner_a) == ["api", "auth", "devops", "docs"]

    # Reorder across columns
    moved = repo.reorder_column(
        owner_id=owner_a,
        task_id=t2.id,
        target_status=TaskStatus.DONE,
        target_position=0,
    )
    assert moved is not None
    assert moved.status == TaskStatus.DONE
    assert moved.position == 0

    done_tasks = repo.list_tasks(
        owner_id=owner_a,
        query=TaskQuery(
            rules=(DeletedStateRule(False), StatusRule(TaskStatus.DONE)),
            sort=TaskSort.POSITION,
        ),
    )
    assert [t.id for t in done_tasks.items] == [t2.id, t3.id]


def test_search_treats_like_wildcards_literally(
    repo_and_owners: tuple[TaskRepo, UUID, UUID],
) -> None:
    repo, owner_a, _ = repo_and_owners

    pct = repo.add(Task.create(owner_id=owner_a, title="Desconto de 50% na fatura", position=0))
    under = repo.add(
        Task.create(owner_id=owner_a, title="Revisar foo_bar", description="snake_case", position=1)
    )
    slash = repo.add(Task.create(owner_id=owner_a, title="Caminho C:\\temp\\log", position=2))
    plain = repo.add(Task.create(owner_id=owner_a, title="Comprar cafe", position=3))

    def search_ids(query: str) -> list[UUID]:
        page = repo.list_tasks(
            owner_id=owner_a,
            query=TaskQuery(rules=(DeletedStateRule(False), SearchTextRule(query))),
        )
        return [t.id for t in page.items]

    assert search_ids("%") == [pct.id]
    assert search_ids("50%") == [pct.id]
    assert search_ids("_") == [under.id]
    assert search_ids("foo_bar") == [under.id]
    assert search_ids("\\") == [slash.id]
    assert search_ids("C:\\temp") == [slash.id]
    assert search_ids("cafe") == [plain.id]
