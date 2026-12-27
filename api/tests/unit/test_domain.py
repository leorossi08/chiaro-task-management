from __future__ import annotations

from datetime import UTC, datetime, timedelta
from uuid import uuid4

import pytest

from chiaro.domain.entities import Task, TaskStatus, User
from chiaro.domain.errors import ValidationError
from chiaro.domain.filters import (
    DeletedStateRule,
    OverdueRule,
    SearchTextRule,
    StatusRule,
    TagRule,
)


def test_task_creation_normalizes_title_and_tags() -> None:
    owner_id = uuid4()
    task = Task.create(
        owner_id=owner_id,
        title="  Escrever o README  ",
        description="  Detalhes iniciais  ",
        tags=[" Docs ", "docs", "API", ""],
    )
    assert task.title == "Escrever o README"
    assert task.description == "Detalhes iniciais"
    assert task.tags == ("docs", "api")
    assert task.status == TaskStatus.TODO
    assert not task.is_deleted


def test_task_rejects_empty_title() -> None:
    with pytest.raises(ValidationError) as exc_info:
        Task.create(owner_id=uuid4(), title="   ")
    assert exc_info.value.code == "invalid_title"


def test_task_overdue_logic() -> None:
    now = datetime.now(UTC)
    past = now - timedelta(hours=2)
    future = now + timedelta(hours=2)

    overdue_task = Task.create(owner_id=uuid4(), title="Atrasada", due_at=past)
    assert overdue_task.is_overdue(now)

    done_task = Task.create(owner_id=uuid4(), title="Feita", status=TaskStatus.DONE, due_at=past)
    assert not done_task.is_overdue(now)

    upcoming_task = Task.create(owner_id=uuid4(), title="Futura", due_at=future)
    assert not upcoming_task.is_overdue(now)

    overdue_task.soft_delete()
    assert not overdue_task.is_overdue(now)


def test_task_duplicate_and_soft_delete_restore() -> None:
    owner_id = uuid4()
    original = Task.create(
        owner_id=owner_id,
        title="Configurar CI",
        description="Pipeline GitHub Actions",
        status=TaskStatus.DOING,
        tags=["devops"],
    )
    copy = original.duplicate(position=3)
    assert copy.id != original.id
    assert copy.title == "Configurar CI (2)"
    assert copy.status == TaskStatus.DOING
    assert copy.position == 3
    assert copy.tags == ("devops",)

    original.soft_delete()
    assert original.is_deleted
    original.restore()
    assert not original.is_deleted


def test_user_normalization_and_rename() -> None:
    user = User.create(name="  Ana   Silva ", email="  ANA@EXAMPLE.COM ", password_hash="hash")
    assert user.name == "Ana Silva"
    assert user.email == "ana@example.com"
    user.rename("Ana Clara")
    assert user.name == "Ana Clara"


def test_filter_rules_compose_cleanly() -> None:
    now = datetime.now(UTC)
    task = Task.create(
        owner_id=uuid4(),
        title="Teste de integração",
        description="Postgres real",
        status=TaskStatus.TODO,
        due_at=now - timedelta(hours=1),
        tags=["api", "qa"],
    )

    assert DeletedStateRule(only_deleted=False).matches(task)
    assert not DeletedStateRule(only_deleted=True).matches(task)
    assert StatusRule(TaskStatus.TODO).matches(task)
    assert not StatusRule(TaskStatus.DONE).matches(task)
    assert SearchTextRule("integração").matches(task)
    assert SearchTextRule("postgres").matches(task)
    assert SearchTextRule("qa").matches(task)
    assert not SearchTextRule("frontend").matches(task)
    assert TagRule("API").matches(task)
    assert not TagRule("web").matches(task)
    assert OverdueRule(reference=now).matches(task)
