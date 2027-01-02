from __future__ import annotations

import hashlib
import secrets
from collections.abc import Callable
from datetime import UTC, datetime, timedelta
from typing import Any, cast
from uuid import UUID, uuid4

from sqlalchemy import ColumnElement, CursorResult, and_, delete, func, or_, select, text, update
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from chiaro.domain.activity import FocusSession, TaskCompletion
from chiaro.domain.entities import (
    Device,
    DeviceAccess,
    LoginSession,
    Project,
    Task,
    TaskSort,
    TaskStatus,
    User,
    following_id,
    utc_now,
)
from chiaro.domain.errors import ConflictError, NotFoundError
from chiaro.domain.filters import (
    DeletedStateRule,
    OverdueRule,
    ProjectRule,
    SearchTextRule,
    StatusRule,
    TagRule,
    TaskFilterRule,
    TaskPage,
    TaskQuery,
)
from chiaro.domain.notes import Note, NoteHead
from chiaro.infrastructure.models import (
    DeviceSessionModel,
    FocusSessionModel,
    LoginChallengeModel,
    NoteModel,
    PasswordResetModel,
    ProjectModel,
    SessionModel,
    TaskCompletionModel,
    TaskModel,
    TrustedBrowserModel,
    UserModel,
)

RuleTranslator = Callable[[Any], ColumnElement[bool]]


def _translate_deleted(rule: DeletedStateRule) -> ColumnElement[bool]:
    if rule.only_deleted:
        return TaskModel.deleted_at.is_not(None)
    return TaskModel.deleted_at.is_(None)


def _translate_project(rule: ProjectRule) -> ColumnElement[bool]:
    return TaskModel.project_id == rule.project_id


def _in_project(project_id: UUID | None) -> tuple[ColumnElement[bool], ...]:
    return () if project_id is None else (TaskModel.project_id == project_id,)


def _translate_status(rule: StatusRule) -> ColumnElement[bool]:
    return TaskModel.status == rule.status.value


def _escape_like(value: str) -> str:
    return value.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")


def _translate_search(rule: SearchTextRule) -> ColumnElement[bool]:
    pattern = f"%{_escape_like(rule.query.strip())}%"
    return or_(
        TaskModel.title.ilike(pattern, escape="\\"),
        TaskModel.description.ilike(pattern, escape="\\"),
        func.array_to_string(TaskModel.tags, " ").ilike(pattern, escape="\\"),
    )


def _translate_tag(rule: TagRule) -> ColumnElement[bool]:
    tag = rule.tag.strip().lower()
    return func.array_position(TaskModel.tags, tag).is_not(None)


def _translate_overdue(rule: OverdueRule) -> ColumnElement[bool]:
    return and_(
        TaskModel.due_at.is_not(None),
        TaskModel.due_at < rule.reference,
        TaskModel.status != TaskStatus.DONE.value,
        TaskModel.deleted_at.is_(None),
    )


FILTER_TRANSLATORS: dict[type[Any], RuleTranslator] = {
    DeletedStateRule: _translate_deleted,
    ProjectRule: _translate_project,
    StatusRule: _translate_status,
    SearchTextRule: _translate_search,
    TagRule: _translate_tag,
    OverdueRule: _translate_overdue,
}


def _to_user(model: UserModel) -> User:
    return User(
        id=model.id,
        name=model.name,
        email=model.email,
        password_hash=model.password_hash,
        reminders=tuple(model.reminders),
        created_at=model.created_at.astimezone(UTC),
        updated_at=model.updated_at.astimezone(UTC),
        last_seen_at=model.last_seen_at.astimezone(UTC),
    )


def _to_task(model: TaskModel) -> Task:
    return Task(
        id=model.id,
        owner_id=model.owner_id,
        title=model.title,
        description=model.description,
        status=TaskStatus(model.status),
        position=model.position,
        due_at=model.due_at.astimezone(UTC) if model.due_at is not None else None,
        tags=tuple(model.tags),
        project_id=model.project_id,
        repeat=model.repeat,
        series=model.series,
        reminders=tuple(model.reminders) if model.reminders is not None else None,
        deleted_at=model.deleted_at.astimezone(UTC) if model.deleted_at is not None else None,
        created_at=model.created_at.astimezone(UTC),
        updated_at=model.updated_at.astimezone(UTC),
    )


def _to_task_model(task: Task) -> TaskModel:
    return TaskModel(
        id=task.id,
        owner_id=task.owner_id,
        project_id=task.project_id,
        title=task.title,
        description=task.description,
        status=task.status.value,
        position=task.position,
        due_at=task.due_at,
        tags=list(task.tags),
        repeat=task.repeat,
        series=task.series,
        reminders=list(task.reminders) if task.reminders is not None else None,
        deleted_at=task.deleted_at,
        created_at=task.created_at,
        updated_at=task.updated_at,
    )


class SqlAlchemyUserRepository:
    def __init__(self, session: Session) -> None:
        self._session = session

    def get_by_id(self, user_id: UUID) -> User | None:
        model = self._session.get(UserModel, user_id)
        return _to_user(model) if model is not None else None

    def get_by_email(self, email: str) -> User | None:
        stmt = select(UserModel).where(UserModel.email == email.strip().lower())
        model = self._session.scalar(stmt)
        return _to_user(model) if model is not None else None

    def add(self, user: User) -> User:
        model = UserModel(
            id=user.id,
            name=user.name,
            email=user.email,
            password_hash=user.password_hash,
            reminders=list(user.reminders),
            created_at=user.created_at,
            updated_at=user.updated_at,
            last_seen_at=user.last_seen_at,
        )
        self._session.add(model)
        try:
            self._session.commit()
        except IntegrityError as exc:
            # Two sign-ups with the same e-mail at the same moment.
            self._session.rollback()
            raise ConflictError(
                "An account with this email already exists.", code="email_already_registered"
            ) from exc
        return user

    def save(self, user: User) -> User:
        model = self._session.get(UserModel, user.id)
        if model is None:
            return self.add(user)
        model.name = user.name
        model.email = user.email
        model.password_hash = user.password_hash
        model.reminders = list(user.reminders)
        model.updated_at = user.updated_at
        self._session.commit()
        return _to_user(model)

    def lock_and_count(self) -> int:
        self._session.execute(text("SELECT pg_advisory_xact_lock(hashtext('signup'))"))
        return self._session.scalar(select(func.count()).select_from(UserModel)) or 0

    def mark_seen(self, user_id: UUID, now: datetime) -> None:
        # At most one write per day.
        self._session.execute(
            update(UserModel)
            .where(UserModel.id == user_id, UserModel.last_seen_at < now - timedelta(days=1))
            .values(last_seen_at=now)
        )
        self._session.commit()

    def delete(self, user_id: UUID) -> None:
        # Tasks go with the account through ON DELETE CASCADE.
        self._session.execute(delete(UserModel).where(UserModel.id == user_id))
        self._session.commit()

    def delete_inactive(self, *, before: datetime) -> int:
        removed = self._session.scalars(
            delete(UserModel).where(UserModel.last_seen_at < before).returning(UserModel.id)
        ).all()
        self._session.commit()
        return len(removed)


class SqlAlchemySessionRepository:
    def __init__(self, session: Session, *, minutes: int) -> None:
        self._session = session
        self._duration = timedelta(minutes=minutes)

    def start(self, user_id: UUID) -> UUID:
        now = utc_now()
        model = SessionModel(
            id=uuid4(), user_id=user_id, created_at=now, expires_at=now + self._duration
        )
        session_id = model.id
        self._session.add(model)
        self._session.commit()
        return session_id

    def find_user(self, session_id: UUID) -> UUID | None:
        return self._session.scalar(
            select(SessionModel.user_id).where(
                SessionModel.id == session_id, SessionModel.expires_at > utc_now()
            )
        )

    def end(self, session_id: UUID) -> None:
        self._session.execute(delete(SessionModel).where(SessionModel.id == session_id))
        self._session.commit()

    def list_active(self, user_id: UUID) -> list[LoginSession]:
        rows = self._session.scalars(
            select(SessionModel)
            .where(SessionModel.user_id == user_id, SessionModel.expires_at > utc_now())
            .order_by(SessionModel.created_at)
        )
        return [
            LoginSession(
                created_at=row.created_at.astimezone(UTC), expires_at=row.expires_at.astimezone(UTC)
            )
            for row in rows
        ]


def _hash_key(key: str) -> str:
    # The key is 32 random bytes, so a fast hash is enough.
    return hashlib.sha256(key.encode()).hexdigest()


class SqlAlchemyDeviceSessionRepository:
    """The key reads "<device id>.<secret>", so a key already swapped still names its device."""

    def __init__(self, session: Session, *, access_minutes: int, key_days: int) -> None:
        self._session = session
        self._access = timedelta(minutes=access_minutes)
        self._key_life = timedelta(days=key_days)

    def connect(self, user_id: UUID) -> DeviceAccess:
        now = utc_now()
        device = DeviceSessionModel(
            id=uuid4(), user_id=user_id, key_hash="", previous_key_hash=None, created_at=now
        )
        return self._issue(device, now)

    def renew(self, key: str) -> DeviceAccess | None:
        try:
            device_id = UUID(key.partition(".")[0])
        except ValueError:
            return None
        # Two renewals at once wait for each other here.
        device = self._session.scalar(
            select(DeviceSessionModel).where(DeviceSessionModel.id == device_id).with_for_update()
        )
        if device is None:
            return None
        now = utc_now()
        given = _hash_key(key)
        known = given in (device.key_hash, device.previous_key_hash)
        if not known or device.expires_at <= now:
            self._end(device)
            return None
        # Also right when the answer to the last renewal was lost and the old key came back.
        device.previous_key_hash = given
        return self._issue(device, now)

    def confirm(self, session_id: UUID) -> None:
        confirmed = self._session.execute(
            update(DeviceSessionModel)
            .where(
                DeviceSessionModel.session_id == session_id,
                DeviceSessionModel.previous_key_hash.is_not(None),
            )
            .values(previous_key_hash=None)
        )
        if cast(CursorResult[Any], confirmed).rowcount:
            self._session.commit()

    def disconnect(self, session_id: UUID) -> None:
        self._session.execute(
            delete(DeviceSessionModel).where(DeviceSessionModel.session_id == session_id)
        )
        self._session.execute(delete(SessionModel).where(SessionModel.id == session_id))
        self._session.commit()

    def list_active(self, user_id: UUID) -> list[Device]:
        rows = self._session.scalars(
            select(DeviceSessionModel)
            .where(DeviceSessionModel.user_id == user_id, DeviceSessionModel.expires_at > utc_now())
            .order_by(DeviceSessionModel.created_at)
        )
        return [
            Device(
                created_at=row.created_at.astimezone(UTC),
                renewed_at=row.renewed_at.astimezone(UTC),
                expires_at=row.expires_at.astimezone(UTC),
            )
            for row in rows
        ]

    def _issue(self, device: DeviceSessionModel, now: datetime) -> DeviceAccess:
        old_session = device.session_id
        access = SessionModel(
            id=uuid4(), user_id=device.user_id, created_at=now, expires_at=now + self._access
        )
        self._session.add(access)
        self._session.flush()  # The device points to this row.
        key = f"{device.id}.{secrets.token_urlsafe(32)}"
        device.key_hash = _hash_key(key)
        device.session_id = access.id
        device.renewed_at = now
        device.expires_at = now + self._key_life
        issued = DeviceAccess(user_id=device.user_id, session_id=access.id, key=key)
        self._session.add(device)
        self._session.flush()
        if old_session is not None:
            self._session.execute(delete(SessionModel).where(SessionModel.id == old_session))
        self._session.commit()
        return issued

    def _end(self, device: DeviceSessionModel) -> None:
        if device.session_id is not None:
            self._session.execute(delete(SessionModel).where(SessionModel.id == device.session_id))
        self._session.execute(delete(DeviceSessionModel).where(DeviceSessionModel.id == device.id))
        self._session.commit()


class SqlAlchemyPasswordResetRepository:
    def __init__(self, session: Session) -> None:
        self._session = session

    def add(self, *, user_id: UUID, token_hash: str, expires_at: datetime) -> None:
        self._session.add(
            PasswordResetModel(token_hash=token_hash, user_id=user_id, expires_at=expires_at)
        )
        self._session.commit()

    def redeem(self, *, token_hash: str, password_hash: str) -> str | None:
        # Deleting is the check: of two requests with the same link, only one gets the row.
        user_id = self._session.scalar(
            delete(PasswordResetModel)
            .where(
                PasswordResetModel.token_hash == token_hash,
                PasswordResetModel.expires_at > utc_now(),
            )
            .returning(PasswordResetModel.user_id)
        )
        if user_id is None:
            self._session.rollback()
            return None
        email = self._session.scalar(
            update(UserModel)
            .where(UserModel.id == user_id)
            .values(password_hash=password_hash, updated_at=utc_now())
            .returning(UserModel.email)
        )
        self._session.execute(delete(SessionModel).where(SessionModel.user_id == user_id))
        self._session.execute(
            delete(DeviceSessionModel).where(DeviceSessionModel.user_id == user_id)
        )
        self._session.execute(
            delete(PasswordResetModel).where(PasswordResetModel.user_id == user_id)
        )
        # Two-step verification stays on: reading someone's e-mail must not turn it off.
        self._session.execute(
            delete(LoginChallengeModel).where(LoginChallengeModel.user_id == user_id)
        )
        self._session.execute(
            delete(TrustedBrowserModel).where(TrustedBrowserModel.user_id == user_id)
        )
        self._session.commit()
        return email


class SqlAlchemyTaskRepository:
    def __init__(self, session: Session) -> None:
        self._session = session

    def get_by_id(self, *, owner_id: UUID, task_id: UUID) -> Task | None:
        stmt = select(TaskModel).where(
            TaskModel.id == task_id,
            TaskModel.owner_id == owner_id,
        )
        model = self._session.scalar(stmt)
        return _to_task(model) if model is not None else None

    def get_for_update(self, *, owner_id: UUID, task_id: UUID) -> Task | None:
        # save() writes every field, so a stale read here would undo a concurrent edit.
        stmt = (
            select(TaskModel)
            .where(TaskModel.id == task_id, TaskModel.owner_id == owner_id)
            .with_for_update()
            .execution_options(populate_existing=True)
        )
        model = self._session.scalar(stmt)
        return _to_task(model) if model is not None else None

    def list_tasks(self, *, owner_id: UUID, query: TaskQuery) -> TaskPage:
        conditions: list[ColumnElement[bool]] = [TaskModel.owner_id == owner_id]
        for rule in query.rules:
            conditions.append(self._translate_rule(rule))

        base_stmt = select(TaskModel).where(*conditions)
        total = self._session.scalar(select(func.count()).select_from(base_stmt.subquery())) or 0

        order_clauses = self._order_clauses(query.sort)
        offset = (query.page - 1) * query.page_size
        rows = self._session.scalars(
            base_stmt.order_by(*order_clauses).offset(offset).limit(query.page_size)
        ).all()

        items = [_to_task(row) for row in rows]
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
        stmt = select(func.max(TaskModel.position)).where(
            TaskModel.owner_id == owner_id,
            TaskModel.status == status.value,
            TaskModel.deleted_at.is_(None),
            *_in_project(project_id),
        )
        current_max = self._session.scalar(stmt)
        return 0 if current_max is None else current_max + 1

    def list_tags(self, *, owner_id: UUID, project_id: UUID | None = None) -> list[str]:
        stmt = select(TaskModel.tags).where(
            TaskModel.owner_id == owner_id,
            TaskModel.deleted_at.is_(None),
            *_in_project(project_id),
        )
        all_tags: set[str] = set()
        for row_tags in self._session.scalars(stmt).all():
            all_tags.update(row_tags)
        return sorted(all_tags)

    def list_all(self, *, owner_id: UUID) -> list[Task]:
        stmt = (
            select(TaskModel)
            .where(TaskModel.owner_id == owner_id)
            .order_by(TaskModel.created_at.asc())
        )
        return [_to_task(row) for row in self._session.scalars(stmt).all()]

    def lock_and_count(self, *, owner_id: UUID) -> int:
        self._session.execute(
            text("SELECT pg_advisory_xact_lock(hashtext(:key))"), {"key": f"tasks|{owner_id}"}
        )
        stmt = select(func.count()).select_from(TaskModel).where(TaskModel.owner_id == owner_id)
        return self._session.scalar(stmt) or 0

    def add(self, task: Task, *, completed_at: datetime | None = None) -> Task:
        model = _to_task_model(task)
        self._session.add(model)
        try:
            self._track_completion(model, previous=None, completed_at=completed_at)
            self._session.commit()
        except IntegrityError as exc:
            self._session.rollback()
            # The id came from the phone and belongs to a task of someone else.
            raise ConflictError("This id is already in use.") from exc
        return _to_task(model)

    def save(
        self,
        task: Task,
        *,
        completed_at: datetime | None = None,
        next_due_at: datetime | None = None,
    ) -> Task:
        model = self._session.scalar(
            select(TaskModel).where(
                TaskModel.id == task.id,
                TaskModel.owner_id == task.owner_id,
            )
        )
        if model is None:
            return self.add(task, completed_at=completed_at)
        previous_status = model.status
        model.title = task.title
        model.description = task.description
        model.status = task.status.value
        model.position = task.position
        model.due_at = task.due_at
        model.tags = list(task.tags)
        model.repeat = task.repeat
        model.reminders = list(task.reminders) if task.reminders is not None else None
        model.deleted_at = task.deleted_at
        model.updated_at = task.updated_at
        self._track_completion(model, previous=previous_status, completed_at=completed_at)
        self._pass_on(model, previous=previous_status, next_due_at=next_due_at)
        self._session.commit()
        return _to_task(model)

    def delete_permanently(self, *, owner_id: UUID, task_id: UUID) -> bool:
        model = self._session.scalar(
            select(TaskModel).where(
                TaskModel.id == task_id,
                TaskModel.owner_id == owner_id,
            )
        )
        if model is None:
            return False
        self._session.delete(model)
        self._session.commit()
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
        moving = self._session.scalar(
            select(TaskModel).where(
                TaskModel.id == task_id,
                TaskModel.owner_id == owner_id,
                TaskModel.deleted_at.is_(None),
            )
        )
        if moving is None:
            return None

        source_status = moving.status
        moving.status = target_status.value

        target_siblings = list(
            self._session.scalars(
                select(TaskModel)
                .where(
                    TaskModel.owner_id == owner_id,
                    TaskModel.status == target_status.value,
                    TaskModel.deleted_at.is_(None),
                    TaskModel.id != task_id,
                    *_in_project(moving.project_id),
                )
                .order_by(TaskModel.position.asc(), TaskModel.created_at.asc())
            ).all()
        )
        clamped_index = min(max(0, target_position), len(target_siblings))
        target_siblings.insert(clamped_index, moving)
        for idx, item in enumerate(target_siblings):
            item.position = idx

        if source_status != target_status.value:
            source_siblings = list(
                self._session.scalars(
                    select(TaskModel)
                    .where(
                        TaskModel.owner_id == owner_id,
                        TaskModel.status == source_status,
                        TaskModel.deleted_at.is_(None),
                        TaskModel.id != task_id,
                        *_in_project(moving.project_id),
                    )
                    .order_by(TaskModel.position.asc(), TaskModel.created_at.asc())
                ).all()
            )
            for idx, item in enumerate(source_siblings):
                item.position = idx

        self._track_completion(moving, previous=source_status, completed_at=completed_at)
        self._pass_on(moving, previous=source_status, next_due_at=next_due_at)
        self._session.commit()
        return _to_task(moving)

    def _track_completion(
        self, model: TaskModel, *, previous: str | None, completed_at: datetime | None = None
    ) -> None:
        """Entering DONE records the moment; leaving it takes the record back."""
        if model.status == previous:
            return
        if model.status == TaskStatus.DONE.value:
            self._session.execute(
                insert(TaskCompletionModel)
                .values(
                    task_id=model.id,
                    owner_id=model.owner_id,
                    project_id=model.project_id,
                    completed_at=completed_at or utc_now(),
                )
                .on_conflict_do_nothing()
            )
        elif previous == TaskStatus.DONE.value:
            self._session.execute(
                delete(TaskCompletionModel).where(TaskCompletionModel.task_id == model.id)
            )

    def _pass_on(self, model: TaskModel, *, previous: str, next_due_at: datetime | None) -> None:
        """A repeating task that enters DONE leaves the next one in its place."""
        done = TaskStatus.DONE.value
        if next_due_at is None or model.repeat is None or model.status != done or previous == done:
            return
        task = _to_task(model)
        following = task.pass_on(next_due_at)
        model.repeat = task.repeat
        model.series = task.series
        # Only the latest completed one stays, or a daily task would fill the board. The
        # history in Performance does not depend on it.
        self._session.execute(
            delete(TaskModel).where(
                TaskModel.owner_id == model.owner_id,
                TaskModel.series == task.series,
                TaskModel.status == done,
                TaskModel.deleted_at.is_(None),
                TaskModel.id != model.id,
            )
        )
        if self._session.get(TaskModel, following.id) is None:
            following.position = self.next_position(
                owner_id=following.owner_id,
                status=following.status,
                project_id=following.project_id,
            )
            self._session.add(_to_task_model(following))
            self._session.flush()  # The notes point to this row.
            for note in self._session.scalars(
                select(NoteModel).where(NoteModel.task_id == model.id)
            ).all():
                # The phone copies them with the same ids.
                self._session.execute(
                    insert(NoteModel)
                    .values(
                        id=following_id(note.id),
                        owner_id=note.owner_id,
                        task_id=following.id,
                        version=note.version,
                        strokes=note.strokes,
                        created_at=note.created_at,
                    )
                    .on_conflict_do_nothing()
                )

    def _translate_rule(self, rule: TaskFilterRule) -> ColumnElement[bool]:
        translator = FILTER_TRANSLATORS.get(type(rule))
        if translator is None:
            raise TypeError(f"Unsupported filter rule: {type(rule).__name__}")
        return translator(rule)

    def _order_clauses(self, sort: TaskSort) -> tuple[Any, ...]:
        if sort == TaskSort.DUE_ASC:
            return (TaskModel.due_at.asc().nulls_last(), TaskModel.position.asc())
        if sort == TaskSort.DUE_DESC:
            return (TaskModel.due_at.desc().nulls_last(), TaskModel.position.asc())
        if sort == TaskSort.CREATED_DESC:
            return (TaskModel.created_at.desc(),)
        if sort == TaskSort.TITLE_ASC:
            return (func.lower(TaskModel.title).asc(), TaskModel.created_at.asc())
        return (TaskModel.position.asc(), TaskModel.created_at.asc())


def _to_project(model: ProjectModel) -> Project:
    return Project(
        id=model.id,
        owner_id=model.owner_id,
        name=model.name,
        color_todo=model.color_todo,
        color_doing=model.color_doing,
        color_done=model.color_done,
        label_todo=model.label_todo,
        label_doing=model.label_doing,
        label_done=model.label_done,
        created_at=model.created_at.astimezone(UTC),
    )


class SqlAlchemyProjectRepository:
    def __init__(self, session: Session) -> None:
        self._session = session

    def list_projects(self, *, owner_id: UUID) -> list[Project]:
        stmt = (
            select(ProjectModel)
            .where(ProjectModel.owner_id == owner_id)
            .order_by(ProjectModel.created_at.asc(), ProjectModel.id.asc())
        )
        return [_to_project(row) for row in self._session.scalars(stmt).all()]

    def get(self, *, owner_id: UUID, project_id: UUID) -> Project | None:
        model = self._session.scalar(
            select(ProjectModel).where(
                ProjectModel.id == project_id, ProjectModel.owner_id == owner_id
            )
        )
        return _to_project(model) if model is not None else None

    def lock(self, *, owner_id: UUID) -> None:
        self._session.execute(
            text("SELECT pg_advisory_xact_lock(hashtext(:key))"), {"key": f"projects|{owner_id}"}
        )

    def add(self, project: Project) -> Project:
        self._session.add(
            ProjectModel(
                id=project.id,
                owner_id=project.owner_id,
                name=project.name,
                color_todo=project.color_todo,
                color_doing=project.color_doing,
                color_done=project.color_done,
                label_todo=project.label_todo,
                label_doing=project.label_doing,
                label_done=project.label_done,
                created_at=project.created_at,
            )
        )
        try:
            self._session.commit()
        except IntegrityError as exc:
            self._session.rollback()
            raise ConflictError("This id is already in use.") from exc
        return project

    def save(self, project: Project) -> Project:
        self._session.execute(
            update(ProjectModel)
            .where(ProjectModel.id == project.id, ProjectModel.owner_id == project.owner_id)
            .values(
                name=project.name,
                color_todo=project.color_todo,
                color_doing=project.color_doing,
                color_done=project.color_done,
                label_todo=project.label_todo,
                label_doing=project.label_doing,
                label_done=project.label_done,
            )
        )
        self._session.commit()
        return project

    def delete(self, *, owner_id: UUID, project_id: UUID) -> None:
        # Tasks go with the project through ON DELETE CASCADE.
        self._session.execute(
            delete(ProjectModel).where(
                ProjectModel.id == project_id, ProjectModel.owner_id == owner_id
            )
        )
        self._session.commit()


class SqlAlchemyActivityRepository:
    def __init__(self, session: Session) -> None:
        self._session = session

    def lock_and_count_focus(self, *, owner_id: UUID, start: datetime, end: datetime) -> int:
        self._session.execute(
            text("SELECT pg_advisory_xact_lock(hashtext(:key))"), {"key": f"focus|{owner_id}"}
        )
        stmt = (
            select(func.count())
            .select_from(FocusSessionModel)
            .where(
                FocusSessionModel.owner_id == owner_id,
                FocusSessionModel.ended_at.between(start, end),
            )
        )
        return self._session.scalar(stmt) or 0

    def add_focus(self, session: FocusSession) -> None:
        self._session.execute(
            insert(FocusSessionModel)
            .values(
                id=session.id,
                owner_id=session.owner_id,
                project_id=session.project_id,
                seconds=session.seconds,
                ended_at=session.ended_at,
            )
            .on_conflict_do_nothing()
        )
        self._session.commit()

    def list_focus(
        self, *, owner_id: UUID, since: datetime | None = None, project_id: UUID | None = None
    ) -> list[FocusSession]:
        stmt = select(FocusSessionModel).where(FocusSessionModel.owner_id == owner_id)
        if since is not None:
            stmt = stmt.where(FocusSessionModel.ended_at >= since)
        if project_id is not None:
            stmt = stmt.where(FocusSessionModel.project_id == project_id)
        return [
            FocusSession(
                id=row.id,
                owner_id=row.owner_id,
                project_id=row.project_id,
                seconds=row.seconds,
                ended_at=row.ended_at.astimezone(UTC),
            )
            for row in self._session.scalars(stmt.order_by(FocusSessionModel.ended_at))
        ]

    def list_completions(
        self, *, owner_id: UUID, since: datetime | None = None, project_id: UUID | None = None
    ) -> list[TaskCompletion]:
        stmt = select(TaskCompletionModel).where(TaskCompletionModel.owner_id == owner_id)
        if since is not None:
            stmt = stmt.where(TaskCompletionModel.completed_at >= since)
        if project_id is not None:
            stmt = stmt.where(TaskCompletionModel.project_id == project_id)
        return [
            TaskCompletion(
                task_id=row.task_id,
                project_id=row.project_id,
                completed_at=row.completed_at.astimezone(UTC),
            )
            for row in self._session.scalars(stmt.order_by(TaskCompletionModel.completed_at))
        ]


def _to_note(model: NoteModel) -> Note:
    return Note(
        id=model.id,
        owner_id=model.owner_id,
        task_id=model.task_id,
        version=model.version,
        strokes=model.strokes,
        created_at=model.created_at.astimezone(UTC),
    )


class SqlAlchemyNoteRepository:
    def __init__(self, session: Session) -> None:
        self._session = session

    def list_heads(self, *, owner_id: UUID) -> list[NoteHead]:
        rows = self._session.execute(
            select(NoteModel.id, NoteModel.task_id, NoteModel.version, NoteModel.created_at)
            .where(NoteModel.owner_id == owner_id)
            .order_by(NoteModel.created_at, NoteModel.id)
        )
        return [
            NoteHead(
                id=row.id,
                task_id=row.task_id,
                version=row.version,
                created_at=row.created_at.astimezone(UTC),
            )
            for row in rows
        ]

    def list_all(self, *, owner_id: UUID) -> list[Note]:
        stmt = (
            select(NoteModel)
            .where(NoteModel.owner_id == owner_id)
            .order_by(NoteModel.created_at, NoteModel.id)
        )
        return [_to_note(row) for row in self._session.scalars(stmt)]

    def get(self, *, owner_id: UUID, note_id: UUID) -> Note | None:
        model = self._session.scalar(
            select(NoteModel).where(NoteModel.id == note_id, NoteModel.owner_id == owner_id)
        )
        return _to_note(model) if model is not None else None

    def lock_and_count_others(self, *, owner_id: UUID, note_id: UUID) -> int:
        self._session.execute(
            text("SELECT pg_advisory_xact_lock(hashtext(:key))"), {"key": f"notes|{owner_id}"}
        )
        stmt = (
            select(func.count())
            .select_from(NoteModel)
            .where(NoteModel.owner_id == owner_id, NoteModel.id != note_id)
        )
        return self._session.scalar(stmt) or 0

    def save(self, note: Note) -> None:
        stmt = insert(NoteModel).values(
            id=note.id,
            owner_id=note.owner_id,
            task_id=note.task_id,
            version=note.version,
            strokes=note.strokes,
            created_at=note.created_at,
        )
        try:
            saved = self._session.scalar(
                stmt.on_conflict_do_update(
                    index_elements=[NoteModel.id],
                    set_={"version": stmt.excluded.version, "strokes": stmt.excluded.strokes},
                    where=NoteModel.owner_id == note.owner_id,
                ).returning(NoteModel.id)
            )
        except IntegrityError as exc:
            # The task was deleted a moment ago.
            self._session.rollback()
            raise NotFoundError("Task not found.", code="task_not_found") from exc
        if saved is None:
            self._session.rollback()
            raise ConflictError("This id is already in use.")
        self._session.commit()

    def delete(self, *, owner_id: UUID, note_id: UUID) -> None:
        self._session.execute(
            delete(NoteModel).where(NoteModel.id == note_id, NoteModel.owner_id == owner_id)
        )
        self._session.commit()
