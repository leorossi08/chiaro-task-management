from __future__ import annotations

from uuid import UUID, uuid4

import pytest

from chiaro.application.auth_use_cases import (
    GetProfile,
    LoginUser,
    LogoutUser,
    RegisterUser,
    UpdateProfile,
)
from chiaro.application.task_use_cases import (
    CreateTask,
    DeleteTask,
    DuplicateTask,
    GetTask,
    ListTasks,
    MoveTask,
    PurgeTask,
    RestoreTask,
    UpdateTask,
)
from chiaro.domain.entities import LoginSession, TaskStatus
from chiaro.domain.errors import ConflictError, NotFoundError, UnauthorizedError
from chiaro.infrastructure.in_memory import InMemoryTaskRepository, InMemoryUserRepository


class FakeHasher:
    def hash(self, password: str) -> str:
        return f"hashed:{password}"

    def verify(self, password: str, password_hash: str) -> bool:
        return password_hash == f"hashed:{password}"


class FakeTokens:
    def create_token(self, *, user_id: UUID, session_id: UUID) -> str:
        del user_id
        return str(session_id)

    def read_session_id(self, token: str) -> UUID:
        return UUID(token)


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


class NoSecondStep:
    def require(self, user_id: UUID, *, trusted_token: str | None = None) -> None:
        del user_id, trusted_token

    def finish(self, challenge: str, code: str) -> UUID:
        raise NotImplementedError


def test_auth_use_cases_flow() -> None:
    users = InMemoryUserRepository()
    hasher = FakeHasher()
    tokens = FakeTokens()
    sessions = FakeSessions()

    reg = RegisterUser(users, hasher, tokens, sessions).execute(
        name="Léo Rossi",
        email="leo@chiaro.app",
        password="strongpassword",
    )
    assert reg.user.email == "leo@chiaro.app"
    assert sessions.find_user(UUID(reg.token)) == reg.user.id

    with pytest.raises(ConflictError) as conflict_exc:
        RegisterUser(users, hasher, tokens, sessions).execute(
            name="Outro",
            email="LEO@chiaro.app",
            password="strongpassword",
        )
    assert conflict_exc.value.code == "email_already_registered"

    logged = LoginUser(users, hasher, tokens, sessions, NoSecondStep()).execute(
        email="leo@chiaro.app",
        password="strongpassword",
    )
    assert logged.user.id == reg.user.id

    # Ends this session only.
    LogoutUser(tokens, sessions).execute(token=logged.token)
    assert list(sessions.active) == [UUID(reg.token)]

    with pytest.raises(UnauthorizedError) as auth_exc:
        LoginUser(users, hasher, tokens, sessions, NoSecondStep()).execute(
            email="leo@chiaro.app", password="wrong"
        )
    assert auth_exc.value.code == "invalid_credentials"

    updated = UpdateProfile(users).execute(user_id=reg.user.id, name="Leonardo Rossi")
    assert updated.name == "Leonardo Rossi"
    assert GetProfile(users).execute(user_id=reg.user.id).name == "Leonardo Rossi"


def test_unknown_email_costs_as_much_as_a_wrong_password() -> None:
    class CountingHasher(FakeHasher):
        calls = 0

        def hash(self, password: str) -> str:
            self.calls += 1
            return super().hash(password)

    hasher = CountingHasher()
    login = LoginUser(
        InMemoryUserRepository(), hasher, FakeTokens(), FakeSessions(), NoSecondStep()
    )
    with pytest.raises(UnauthorizedError):
        login.execute(email="ninguem@chiaro.app", password="qualquer")
    assert hasher.calls == 1


def test_task_use_cases_and_owner_isolation() -> None:
    repo = InMemoryTaskRepository()
    owner_a = uuid4()
    owner_b = uuid4()

    t1 = CreateTask(repo, repo).execute(owner_id=owner_a, title="Primeira", tags=["api"])
    t2 = CreateTask(repo, repo).execute(owner_id=owner_a, title="Segunda", tags=["web"])
    assert t1.position == 0
    assert t2.position == 1

    # Owner B cannot see or mutate Owner A's task
    with pytest.raises(NotFoundError) as not_found_exc:
        GetTask(repo).execute(owner_id=owner_b, task_id=t1.id)
    assert not_found_exc.value.code == "task_not_found"
    with pytest.raises(NotFoundError):
        UpdateTask(repo, repo).execute(owner_id=owner_b, task_id=t1.id, title="Hack")
    with pytest.raises(NotFoundError):
        DeleteTask(repo, repo).execute(owner_id=owner_b, task_id=t1.id)

    # Move, duplicate, delete, restore, purge
    moved = MoveTask(repo).execute(
        owner_id=owner_a,
        task_id=t1.id,
        target_status=TaskStatus.DOING,
        target_position=0,
    )
    assert moved.status == TaskStatus.DOING

    copy = DuplicateTask(repo, repo).execute(owner_id=owner_a, task_id=t1.id)
    assert copy.title == "Primeira (2)"
    assert copy.status == TaskStatus.DOING

    DeleteTask(repo, repo).execute(owner_id=owner_a, task_id=copy.id)
    trash = ListTasks(repo).execute(owner_id=owner_a, only_deleted=True)
    assert [t.id for t in trash.items] == [copy.id]

    restored = RestoreTask(repo, repo).execute(owner_id=owner_a, task_id=copy.id)
    assert not restored.is_deleted

    PurgeTask(repo).execute(owner_id=owner_a, task_id=copy.id)
    with pytest.raises(NotFoundError):
        GetTask(repo).execute(owner_id=owner_a, task_id=copy.id)
