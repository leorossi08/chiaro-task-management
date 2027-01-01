from __future__ import annotations

import re
from dataclasses import dataclass, field
from datetime import UTC, datetime
from enum import StrEnum
from uuid import UUID, uuid4

from chiaro.domain.errors import ValidationError

MAX_DESCRIPTION = 10_000
MAX_REMINDERS = 5
MAX_REMINDER_MINUTES = 30 * 24 * 60


def utc_now() -> datetime:
    return datetime.now(UTC)


def normalize_email(raw: str) -> str:
    email = raw.strip().lower()
    if not email or "@" not in email or "." not in email.split("@")[-1]:
        raise ValidationError("Invalid email address.", code="invalid_email")
    return email


def normalize_name(raw: str) -> str:
    name = " ".join(raw.strip().split())
    if len(name) < 2 or len(name) > 80:
        raise ValidationError("Name must be between 2 and 80 characters.", code="invalid_name")
    return name


def normalize_title(raw: str) -> str:
    title = raw.strip()
    if not title or len(title) > 160:
        raise ValidationError(
            "Task title must be between 1 and 160 characters.",
            code="invalid_title",
        )
    return title


def normalize_description(raw: str | None) -> str:
    if raw is None:
        return ""
    desc = raw.strip()
    if len(desc) > MAX_DESCRIPTION:
        raise ValidationError(
            f"Description must be at most {MAX_DESCRIPTION} characters.",
            code="invalid_description",
        )
    return desc


def normalize_tags(raw_tags: list[str] | tuple[str, ...]) -> tuple[str, ...]:
    seen: set[str] = set()
    cleaned: list[str] = []
    for raw in raw_tags:
        tag = raw.strip().lower()
        if not tag:
            continue
        if len(tag) > 32:
            raise ValidationError("Each tag must be at most 32 characters.", code="invalid_tag")
        if tag not in seen:
            seen.add(tag)
            cleaned.append(tag)
    if len(cleaned) > 10:
        raise ValidationError("A task can have at most 10 tags.", code="too_many_tags")
    return tuple(cleaned)


def normalize_project_name(raw: str) -> str:
    name = " ".join(raw.strip().split())
    if not name or len(name) > 60:
        raise ValidationError(
            "Project name must be between 1 and 60 characters.", code="invalid_project_name"
        )
    return name


def normalize_color(raw: str | None) -> str | None:
    """None means "use the default colour of the theme"."""
    if raw is None:
        return None
    color = raw.strip().lower()
    if not re.fullmatch(r"#[0-9a-f]{6}", color):
        raise ValidationError("Colour must look like #a855f7.", code="invalid_color")
    return color


def normalize_column_label(raw: str | None) -> str | None:
    """None or blank means "use the translated default label of the column"."""
    if raw is None:
        return None
    label = raw.strip()
    if not label:
        return None
    if len(label) > 24:
        raise ValidationError(
            "Column label must be at most 24 characters.", code="invalid_column_label"
        )
    return label


def normalize_reminders(raw: list[int] | tuple[int, ...]) -> tuple[int, ...]:
    """Minutes before the due date at which the phone warns. Empty means no warning."""
    reminders = tuple(sorted(set(raw)))
    if len(reminders) > MAX_REMINDERS:
        raise ValidationError(
            f"At most {MAX_REMINDERS} reminders are allowed.", code="too_many_reminders"
        )
    if any(not 0 <= minutes <= MAX_REMINDER_MINUTES for minutes in reminders):
        raise ValidationError(
            "A reminder can be at most 30 days before the due date.", code="invalid_reminder"
        )
    return reminders


def normalize_repeat(raw: str) -> str:
    """`daily`, `weekly:1,3` (Sunday is 0) or `monthly:31` (the last day in shorter months)."""
    if not re.fullmatch(r"daily|weekly:[0-6](,[0-6]){0,6}|monthly:([1-9]|[12]\d|3[01])", raw):
        raise ValidationError("Unknown repetition.", code="invalid_repeat")
    return raw


def following_id(task_id: UUID) -> UUID:
    """The id of the next task of a repetition.

    It depends only on the current one: completing the same task on the phone and on the
    site creates a single next task. The phone counts the same way.
    """
    mask = (1 << 48) - 1
    return UUID(int=(task_id.int & ~mask) | ((task_id.int + 1) & mask))


class TaskStatus(StrEnum):
    TODO = "todo"
    DOING = "doing"
    DONE = "done"


class TaskSort(StrEnum):
    POSITION = "position"
    DUE_ASC = "due_asc"
    DUE_DESC = "due_desc"
    CREATED_DESC = "created_desc"
    TITLE_ASC = "title_asc"


@dataclass
class User:
    id: UUID
    name: str
    email: str
    password_hash: str
    created_at: datetime
    updated_at: datetime
    last_seen_at: datetime
    reminders: tuple[int, ...] = (0,)
    """In minutes before the due date, for the tasks without a choice of their own."""

    @classmethod
    def create(cls, *, name: str, email: str, password_hash: str) -> User:
        now = utc_now()
        return cls(
            id=uuid4(),
            name=normalize_name(name),
            email=normalize_email(email),
            password_hash=password_hash,
            created_at=now,
            updated_at=now,
            last_seen_at=now,
        )

    def rename(self, new_name: str) -> None:
        self.name = normalize_name(new_name)
        self.updated_at = utc_now()

    def choose_reminders(self, reminders: list[int]) -> None:
        self.reminders = normalize_reminders(reminders)
        self.updated_at = utc_now()


@dataclass(frozen=True)
class LoginSession:
    created_at: datetime
    expires_at: datetime


@dataclass(frozen=True)
class Device:
    created_at: datetime
    renewed_at: datetime
    expires_at: datetime


@dataclass(frozen=True)
class DeviceAccess:
    """What a phone receives when it connects or renews."""

    user_id: UUID
    session_id: UUID
    key: str


@dataclass
class Project:
    id: UUID
    owner_id: UUID
    name: str
    """Empty for the automatic first project; the web app shows a translated name."""
    color_todo: str | None = None
    color_doing: str | None = None
    color_done: str | None = None
    label_todo: str | None = None
    label_doing: str | None = None
    label_done: str | None = None
    created_at: datetime = field(default_factory=utc_now)

    @classmethod
    def create(cls, *, owner_id: UUID, name: str, id: UUID | None = None) -> Project:
        return cls(id=id or uuid4(), owner_id=owner_id, name=normalize_project_name(name))

    @classmethod
    def first(cls, *, owner_id: UUID) -> Project:
        return cls(id=uuid4(), owner_id=owner_id, name="")


@dataclass
class Task:
    id: UUID
    owner_id: UUID
    title: str
    description: str = ""
    status: TaskStatus = TaskStatus.TODO
    position: int = 0
    due_at: datetime | None = None
    tags: tuple[str, ...] = field(default_factory=tuple)
    deleted_at: datetime | None = None
    project_id: UUID | None = None
    repeat: str | None = None
    """Only on the open task: completing it passes the rule on to the next one."""
    series: UUID | None = None
    """Shared by the tasks of one repetition, from the first completion on."""
    reminders: tuple[int, ...] | None = None
    """In minutes before the due date. None follows the person's usual choice."""
    created_at: datetime = field(default_factory=utc_now)
    updated_at: datetime = field(default_factory=utc_now)

    @classmethod
    def create(
        cls,
        *,
        owner_id: UUID,
        title: str,
        description: str | None = None,
        status: TaskStatus = TaskStatus.TODO,
        position: int = 0,
        due_at: datetime | None = None,
        tags: list[str] | tuple[str, ...] = (),
        project_id: UUID | None = None,
        id: UUID | None = None,
        repeat: str | None = None,
        reminders: list[int] | tuple[int, ...] | None = None,
    ) -> Task:
        now = utc_now()
        normalized_due = due_at.astimezone(UTC) if due_at is not None else None
        return cls(
            id=id or uuid4(),
            owner_id=owner_id,
            title=normalize_title(title),
            description=normalize_description(description),
            status=status,
            position=max(0, position),
            due_at=normalized_due,
            tags=normalize_tags(tags),
            deleted_at=None,
            project_id=project_id,
            # The next date is counted from the due date, so there is no repetition without one.
            repeat=normalize_repeat(repeat) if repeat and normalized_due else None,
            reminders=normalize_reminders(reminders) if reminders is not None else None,
            created_at=now,
            updated_at=now,
        )

    @property
    def is_deleted(self) -> bool:
        return self.deleted_at is not None

    def is_overdue(self, reference: datetime | None = None) -> bool:
        if self.due_at is None or self.status == TaskStatus.DONE or self.is_deleted:
            return False
        ref = reference or utc_now()
        return self.due_at < ref

    def update(
        self,
        *,
        title: str | None = None,
        description: str | None = None,
        status: TaskStatus | None = None,
        due_at: datetime | None = None,
        clear_due_at: bool = False,
        tags: list[str] | tuple[str, ...] | None = None,
        repeat: str | None = None,
        clear_repeat: bool = False,
        reminders: list[int] | tuple[int, ...] | None = None,
        clear_reminders: bool = False,
    ) -> None:
        if title is not None:
            self.title = normalize_title(title)
        if description is not None:
            self.description = normalize_description(description)
        if status is not None:
            self.status = status
        if clear_due_at:
            self.due_at = None
        elif due_at is not None:
            self.due_at = due_at.astimezone(UTC)
        if tags is not None:
            self.tags = normalize_tags(tags)
        if repeat is not None:
            self.repeat = normalize_repeat(repeat)
        if clear_repeat or self.due_at is None:
            self.repeat = None
        if clear_reminders:
            self.reminders = None
        elif reminders is not None:
            self.reminders = normalize_reminders(reminders)
        self.updated_at = utc_now()

    def move(self, *, status: TaskStatus, position: int) -> None:
        if position < 0:
            raise ValidationError(
                "Task position cannot be negative.",
                code="invalid_position",
            )
        self.status = status
        self.position = position
        self.updated_at = utc_now()

    def pass_on(self, next_due_at: datetime) -> Task:
        """Hands the repetition to the next task, which is returned."""
        following = Task.create(
            id=following_id(self.id),
            owner_id=self.owner_id,
            title=self.title,
            description=self.description,
            due_at=next_due_at,
            tags=self.tags,
            project_id=self.project_id,
            repeat=self.repeat,
            reminders=self.reminders,
        )
        self.series = following.series = self.series or self.id
        self.repeat = None
        return following

    def duplicate(self, *, position: int) -> Task:
        suffix = " (2)"
        base = self.title[: 160 - len(suffix)].rstrip()
        return Task.create(
            owner_id=self.owner_id,
            title=f"{base}{suffix}",
            description=self.description,
            status=self.status,
            position=position,
            due_at=self.due_at,
            tags=self.tags,
            project_id=self.project_id,
            repeat=self.repeat,
            reminders=self.reminders,
        )

    def soft_delete(self) -> None:
        now = utc_now()
        self.deleted_at = now
        self.updated_at = now

    def restore(self) -> None:
        self.deleted_at = None
        self.updated_at = utc_now()
