from __future__ import annotations

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, EmailStr, Field

from chiaro.domain.entities import Task, TaskStatus, User


class RegisterRequest(BaseModel):
    name: str = Field(min_length=2, max_length=80)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class UpdateProfileRequest(BaseModel):
    name: str = Field(min_length=2, max_length=80)


class DeleteAccountRequest(BaseModel):
    password: str = Field(min_length=1, max_length=128)


class UserResponse(BaseModel):
    id: UUID
    name: str
    email: str
    created_at: datetime
    updated_at: datetime

    @classmethod
    def from_domain(cls, user: User) -> UserResponse:
        return cls(
            id=user.id,
            name=user.name,
            email=user.email,
            created_at=user.created_at,
            updated_at=user.updated_at,
        )


class CreateTaskRequest(BaseModel):
    title: str = Field(min_length=1, max_length=160)
    description: str = Field(default="", max_length=2000)
    status: TaskStatus = TaskStatus.TODO
    due_at: datetime | None = None
    tags: list[str] = Field(default_factory=list, max_length=10)


class UpdateTaskRequest(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=160)
    description: str | None = Field(default=None, max_length=2000)
    status: TaskStatus | None = None
    due_at: datetime | None = None
    clear_due_at: bool = False
    tags: list[str] | None = Field(default=None, max_length=10)


class MoveTaskRequest(BaseModel):
    status: TaskStatus
    position: int = Field(ge=0)


class TaskResponse(BaseModel):
    id: UUID
    title: str
    description: str
    status: TaskStatus
    position: int
    due_at: datetime | None
    is_overdue: bool
    tags: list[str]
    deleted_at: datetime | None
    created_at: datetime
    updated_at: datetime

    @classmethod
    def from_domain(cls, task: Task) -> TaskResponse:
        return cls(
            id=task.id,
            title=task.title,
            description=task.description,
            status=task.status,
            position=task.position,
            due_at=task.due_at,
            is_overdue=task.is_overdue(),
            tags=list(task.tags),
            deleted_at=task.deleted_at,
            created_at=task.created_at,
            updated_at=task.updated_at,
        )


class TaskListResponse(BaseModel):
    items: list[TaskResponse]
    total: int
    page: int
    page_size: int
    has_more: bool


class TagListResponse(BaseModel):
    tags: list[str]


class ExportResponse(BaseModel):
    profile: UserResponse
    tasks: list[TaskResponse]
