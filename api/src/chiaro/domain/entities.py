from __future__ import annotations

from dataclasses import dataclass, field
from datetime import UTC, datetime
from enum import StrEnum
from uuid import UUID, uuid4

from chiaro.domain.errors import ValidationError


def utc_now() -> datetime:
    return datetime.now(UTC)


def normalize_email(raw: str) -> str:
    email = raw.strip().lower()
    if not email or "@" not in email or "." not in email.split("@")[-1]:
        raise ValidationError("Informe um e-mail válido.")
    return email


def normalize_name(raw: str) -> str:
    name = " ".join(raw.strip().split())
    if len(name) < 2 or len(name) > 80:
        raise ValidationError("O nome deve ter entre 2 e 80 caracteres.")
    return name


def normalize_title(raw: str) -> str:
    title = raw.strip()
    if not title or len(title) > 160:
        raise ValidationError("O título da tarefa deve ter entre 1 e 160 caracteres.")
    return title


def normalize_description(raw: str | None) -> str:
    if raw is None:
        return ""
    desc = raw.strip()
    if len(desc) > 2000:
        raise ValidationError("A descrição pode ter no máximo 2000 caracteres.")
    return desc


def normalize_tags(raw_tags: list[str] | tuple[str, ...]) -> tuple[str, ...]:
    seen: set[str] = set()
    cleaned: list[str] = []
    for raw in raw_tags:
        tag = raw.strip().lower()
        if not tag:
            continue
        if len(tag) > 32:
            raise ValidationError("Cada tag pode ter no máximo 32 caracteres.")
        if tag not in seen:
            seen.add(tag)
            cleaned.append(tag)
    if len(cleaned) > 10:
        raise ValidationError("Uma tarefa pode ter no máximo 10 tags.")
    return tuple(cleaned)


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
        )

    def rename(self, new_name: str) -> None:
        self.name = normalize_name(new_name)
        self.updated_at = utc_now()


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
    ) -> Task:
        now = utc_now()
        normalized_due = due_at.astimezone(UTC) if due_at is not None else None
        return cls(
            id=uuid4(),
            owner_id=owner_id,
            title=normalize_title(title),
            description=normalize_description(description),
            status=status,
            position=max(0, position),
            due_at=normalized_due,
            tags=normalize_tags(tags),
            deleted_at=None,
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
        self.updated_at = utc_now()

    def move(self, *, status: TaskStatus, position: int) -> None:
        if position < 0:
            raise ValidationError("A posição da tarefa não pode ser negativa.")
        self.status = status
        self.position = position
        self.updated_at = utc_now()

    def duplicate(self, *, position: int) -> Task:
        return Task.create(
            owner_id=self.owner_id,
            title=f"{self.title} (cópia)"[:160],
            description=self.description,
            status=self.status,
            position=position,
            due_at=self.due_at,
            tags=self.tags,
        )

    def soft_delete(self) -> None:
        now = utc_now()
        self.deleted_at = now
        self.updated_at = now

    def restore(self) -> None:
        self.deleted_at = None
        self.updated_at = utc_now()
