from __future__ import annotations

from datetime import date, datetime
from typing import Annotated, Any, Literal
from uuid import UUID

from pydantic import AwareDatetime, BaseModel, EmailStr, Field

from chiaro.domain.activity import (
    MAX_FOCUS_SECONDS,
    DayActivity,
    FocusSession,
    TaskCompletion,
)
from chiaro.domain.entities import (
    MAX_DESCRIPTION,
    Device,
    LoginSession,
    Project,
    Task,
    TaskStatus,
    User,
)
from chiaro.domain.notes import MAX_NOTE_POINTS, MAX_NOTE_STROKES, Note, NoteHead
from chiaro.domain.two_factor import TrustedBrowser, TwoFactor

Language = Literal["pt-BR", "en-US", "it-IT"]


class RegisterRequest(BaseModel):
    """Only the address: the name and password come with the link."""

    email: EmailStr
    language: Language = "pt-BR"


class ConfirmSignupRequest(BaseModel):
    token: str = Field(min_length=1, max_length=1024)
    name: str = Field(min_length=2, max_length=80)
    password: str = Field(min_length=8, max_length=128)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


# Six digits, or a recovery code with its dashes and some spaces.
MfaCode = Annotated[str, Field(min_length=6, max_length=40)]


class VerifyDeviceRequest(BaseModel):
    challenge: str = Field(min_length=1, max_length=128)
    code: MfaCode


class VerifyLoginRequest(VerifyDeviceRequest):
    trust_browser: bool = False


class ForgotPasswordRequest(BaseModel):
    email: EmailStr
    language: Language = "pt-BR"


class ResetPasswordRequest(BaseModel):
    token: str = Field(min_length=1, max_length=128)
    password: str = Field(min_length=8, max_length=128)


class UpdateProfileRequest(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=80)
    reminders: list[int] | None = None


class DeleteAccountRequest(BaseModel):
    password: str = Field(min_length=1, max_length=128)
    # Only with two-step verification on.
    code: MfaCode | None = None


class UserResponse(BaseModel):
    id: UUID
    name: str
    email: str
    reminders: list[int]
    created_at: datetime
    updated_at: datetime

    @classmethod
    def from_domain(cls, user: User) -> UserResponse:
        return cls(
            id=user.id,
            name=user.name,
            email=user.email,
            reminders=list(user.reminders),
            created_at=user.created_at,
            updated_at=user.updated_at,
        )


class ExportedProfile(UserResponse):
    last_seen_at: datetime

    @classmethod
    def from_domain(cls, user: User) -> ExportedProfile:
        return cls(
            **UserResponse.from_domain(user).model_dump(),
            last_seen_at=user.last_seen_at,
        )


class SessionResponse(BaseModel):
    created_at: datetime
    expires_at: datetime

    @classmethod
    def from_domain(cls, session: LoginSession) -> SessionResponse:
        return cls(created_at=session.created_at, expires_at=session.expires_at)


class DeviceResponse(BaseModel):
    created_at: datetime
    renewed_at: datetime
    expires_at: datetime

    @classmethod
    def from_domain(cls, device: Device) -> DeviceResponse:
        return cls(
            created_at=device.created_at,
            renewed_at=device.renewed_at,
            expires_at=device.expires_at,
        )


class PasswordRequest(BaseModel):
    password: str = Field(min_length=1, max_length=128)


class CodeRequest(BaseModel):
    code: MfaCode


class PasswordAndCodeRequest(PasswordRequest, CodeRequest):
    pass


class TwoFactorSetupResponse(BaseModel):
    secret: str
    uri: str


class RecoveryCodesResponse(BaseModel):
    recovery_codes: list[str]


class TrustedBrowserResponse(BaseModel):
    id: UUID
    name: str
    created_at: datetime
    expires_at: datetime

    @classmethod
    def from_domain(cls, browser: TrustedBrowser) -> TrustedBrowserResponse:
        return cls(
            id=browser.id,
            name=browser.name,
            created_at=browser.created_at,
            expires_at=browser.expires_at,
        )


class TwoFactorResponse(BaseModel):
    available: bool
    enabled_at: datetime | None
    recovery_codes_left: int
    trusted_browsers: list[TrustedBrowserResponse]


class ExportedTwoFactor(BaseModel):
    created_at: datetime
    enabled_at: datetime | None

    @classmethod
    def from_domain(cls, factor: TwoFactor) -> ExportedTwoFactor:
        return cls(created_at=factor.created_at, enabled_at=factor.enabled_at)


class ExportedTrustedBrowser(BaseModel):
    name: str
    created_at: datetime
    expires_at: datetime

    @classmethod
    def from_domain(cls, browser: TrustedBrowser) -> ExportedTrustedBrowser:
        return cls(name=browser.name, created_at=browser.created_at, expires_at=browser.expires_at)


class RenewDeviceRequest(BaseModel):
    key: str = Field(min_length=1, max_length=128)


class DeviceSessionResponse(BaseModel):
    user: UserResponse
    access_token: str
    key: str


class CreateTaskRequest(BaseModel):
    # Chosen by the phone app, so that sending the same task again does not duplicate it.
    id: UUID | None = None
    completed_at: AwareDatetime | None = None
    title: str = Field(min_length=1, max_length=160)
    description: str = Field(default="", max_length=MAX_DESCRIPTION)
    status: TaskStatus = TaskStatus.TODO
    due_at: datetime | None = None
    tags: list[str] = Field(default_factory=list, max_length=10)
    project_id: UUID | None = None
    repeat: str | None = Field(default=None, max_length=20)
    reminders: list[int] | None = None


class UpdateTaskRequest(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=160)
    description: str | None = Field(default=None, max_length=MAX_DESCRIPTION)
    status: TaskStatus | None = None
    due_at: datetime | None = None
    clear_due_at: bool = False
    completed_at: AwareDatetime | None = None
    tags: list[str] | None = Field(default=None, max_length=10)
    repeat: str | None = Field(default=None, max_length=20)
    reminders: list[int] | None = None
    clear_repeat: bool = False
    clear_reminders: bool = False
    # Counted on the device, which knows the person's time zone.
    next_due_at: AwareDatetime | None = None


class MoveTaskRequest(BaseModel):
    status: TaskStatus
    position: int = Field(ge=0)
    completed_at: AwareDatetime | None = None
    next_due_at: AwareDatetime | None = None


class TaskResponse(BaseModel):
    id: UUID
    project_id: UUID | None
    title: str
    description: str
    status: TaskStatus
    position: int
    due_at: datetime | None
    is_overdue: bool
    tags: list[str]
    repeat: str | None
    series: UUID | None
    reminders: list[int] | None
    deleted_at: datetime | None
    created_at: datetime
    updated_at: datetime

    @classmethod
    def from_domain(cls, task: Task) -> TaskResponse:
        return cls(
            id=task.id,
            project_id=task.project_id,
            title=task.title,
            description=task.description,
            status=task.status,
            position=task.position,
            due_at=task.due_at,
            is_overdue=task.is_overdue(),
            tags=list(task.tags),
            repeat=task.repeat,
            series=task.series,
            reminders=list(task.reminders) if task.reminders is not None else None,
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


class CreateProjectRequest(BaseModel):
    id: UUID | None = None
    name: str = Field(min_length=1, max_length=60)


class UpdateProjectRequest(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=60)
    color_todo: str | None = Field(default=None, max_length=7)
    color_doing: str | None = Field(default=None, max_length=7)
    color_done: str | None = Field(default=None, max_length=7)
    label_todo: str | None = Field(default=None, max_length=24)
    label_doing: str | None = Field(default=None, max_length=24)
    label_done: str | None = Field(default=None, max_length=24)


class ProjectResponse(BaseModel):
    id: UUID
    name: str
    color_todo: str | None
    color_doing: str | None
    color_done: str | None
    label_todo: str | None = None
    label_doing: str | None = None
    label_done: str | None = None
    created_at: datetime

    @classmethod
    def from_domain(cls, project: Project) -> ProjectResponse:
        return cls(
            id=project.id,
            name=project.name,
            color_todo=project.color_todo,
            color_doing=project.color_doing,
            color_done=project.color_done,
            label_todo=project.label_todo,
            label_doing=project.label_doing,
            label_done=project.label_done,
            created_at=project.created_at,
        )


Coordinate = Annotated[float, Field(ge=-1_000, le=100_000, allow_inf_nan=False)]
Pressure = Annotated[float, Field(ge=0, le=1, allow_inf_nan=False)]


class StrokeBody(BaseModel):
    id: str = Field(pattern=r"^[\w-]{1,40}$")
    # Place in the list of inks: the color follows the theme.
    ink: int = Field(ge=0, le=31)
    width: float = Field(gt=0, le=60, allow_inf_nan=False)
    points: list[tuple[Coordinate, Coordinate, Pressure]] = Field(
        min_length=1, max_length=MAX_NOTE_POINTS
    )


class SaveNoteRequest(BaseModel):
    task_id: UUID
    version: UUID
    # An empty sheet is deleted instead.
    strokes: list[StrokeBody] = Field(min_length=1, max_length=MAX_NOTE_STROKES)


class NoteHeadResponse(BaseModel):
    id: UUID
    task_id: UUID
    version: UUID
    created_at: datetime

    @classmethod
    def from_domain(cls, note: NoteHead) -> NoteHeadResponse:
        return cls(
            id=note.id, task_id=note.task_id, version=note.version, created_at=note.created_at
        )


class NoteResponse(BaseModel):
    id: UUID
    task_id: UUID
    version: UUID
    created_at: datetime
    strokes: list[dict[str, Any]]

    @classmethod
    def from_domain(cls, note: Note) -> NoteResponse:
        return cls(
            id=note.id,
            task_id=note.task_id,
            version=note.version,
            created_at=note.created_at,
            strokes=note.strokes,
        )


class SyncResponse(BaseModel):
    """Everything the phone app keeps a copy of. `tasks` includes the trash.

    The strokes of the notes may be large, so the app asks only for the ones it lacks.
    """

    user: UserResponse
    projects: list[ProjectResponse]
    tasks: list[TaskResponse]
    notes: list[NoteHeadResponse]


class RecordFocusRequest(BaseModel):
    seconds: int = Field(ge=1, le=MAX_FOCUS_SECONDS)
    ended_at: AwareDatetime
    project_id: UUID | None = None


class DayActivityResponse(BaseModel):
    date: date
    focus_seconds: int
    focus_count: int
    tasks_completed: int

    @classmethod
    def from_domain(cls, day: DayActivity) -> DayActivityResponse:
        return cls(
            date=day.day,
            focus_seconds=day.focus_seconds,
            focus_count=day.focus_count,
            tasks_completed=day.tasks_completed,
        )


class StatsResponse(BaseModel):
    days: list[DayActivityResponse]


class FocusSessionResponse(BaseModel):
    id: UUID
    project_id: UUID | None
    seconds: int
    ended_at: datetime

    @classmethod
    def from_domain(cls, session: FocusSession) -> FocusSessionResponse:
        return cls(
            id=session.id,
            project_id=session.project_id,
            seconds=session.seconds,
            ended_at=session.ended_at,
        )


class TaskCompletionResponse(BaseModel):
    task_id: UUID
    project_id: UUID | None
    completed_at: datetime

    @classmethod
    def from_domain(cls, done: TaskCompletion) -> TaskCompletionResponse:
        return cls(task_id=done.task_id, project_id=done.project_id, completed_at=done.completed_at)


class ExportResponse(BaseModel):
    profile: ExportedProfile
    sessions: list[SessionResponse]
    devices: list[DeviceResponse]
    two_factor: ExportedTwoFactor | None
    trusted_browsers: list[ExportedTrustedBrowser]
    projects: list[ProjectResponse]
    tasks: list[TaskResponse]
    notes: list[NoteResponse] | list[NoteHeadResponse]
    focus_sessions: list[FocusSessionResponse]
    task_completions: list[TaskCompletionResponse]
