from __future__ import annotations

import os
from collections.abc import Generator
from uuid import UUID

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine, delete, make_url
from sqlalchemy.orm import Session, sessionmaker

from chiaro.domain.entities import User
from chiaro.http.app import create_app
from chiaro.infrastructure.config import Settings
from chiaro.infrastructure.db import Base, create_db_engine, create_session_factory
from chiaro.infrastructure.models import AuthAttemptModel, TaskModel, UserModel
from chiaro.infrastructure.repositories import SqlAlchemyUserRepository


def check_test_database(url: str) -> str:
    """The tests empty the tables: refuse any database not named as a test one."""
    name = make_url(url).database or ""
    if not name.endswith("_test"):
        raise pytest.UsageError(
            f"DATABASE_URL points to {name!r}. The tests erase its data, so its name must end "
            "in '_test' (for example chiaro_test)."
        )
    return url


def _test_database_url() -> str:
    return check_test_database(os.environ["DATABASE_URL"])


@pytest.fixture(scope="session")
def pg_engine() -> Generator[Engine, None, None]:
    engine = create_db_engine(_test_database_url())
    Base.metadata.create_all(engine)
    yield engine
    engine.dispose()


@pytest.fixture()
def pg_session(pg_engine: Engine) -> Generator[Session, None, None]:
    factory: sessionmaker[Session] = create_session_factory(pg_engine)
    with factory() as session:
        session.execute(delete(AuthAttemptModel))
        session.execute(delete(TaskModel))
        session.execute(delete(UserModel))
        session.commit()
        yield session
        session.rollback()
        session.execute(delete(AuthAttemptModel))
        session.execute(delete(TaskModel))
        session.execute(delete(UserModel))
        session.commit()


@pytest.fixture()
def api_client(pg_engine: Engine, pg_session: Session) -> Generator[TestClient, None, None]:
    del pg_session
    settings = Settings(
        database_url=_test_database_url(),
        jwt_secret="test-secret-with-at-least-thirty-two-bytes-length",
        cookie_secure=False,
        mfa_encryption_key="ab" * 32,
        cors_origins="http://localhost:5173",
        # Tests of the wait set their own; nine seconds for each link would slow the suite.
        password_reset_min_seconds=0,
    )
    app = create_app(settings=settings, engine=pg_engine)
    with TestClient(app) as client:
        yield client


def seed_pg_user(session: Session, email: str = "owner@chiaro.app") -> UUID:
    repo = SqlAlchemyUserRepository(session)
    user = User.create(name="Owner", email=email, password_hash="hashed")
    repo.add(user)
    return user.id
