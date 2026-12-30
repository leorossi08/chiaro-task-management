from __future__ import annotations

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, status

from chiaro.application.note_use_cases import GetNote, SaveNote
from chiaro.http.dependencies import (
    get_app_settings,
    get_current_user_id,
    get_note_repository,
    get_task_repository,
)
from chiaro.http.schemas import NoteHeadResponse, NoteResponse, SaveNoteRequest
from chiaro.infrastructure.config import Settings
from chiaro.infrastructure.repositories import SqlAlchemyNoteRepository, SqlAlchemyTaskRepository

router = APIRouter(prefix="/notes", tags=["notes"])


@router.get("", response_model=list[NoteHeadResponse])
def list_notes(
    task_id: UUID,
    user_id: Annotated[UUID, Depends(get_current_user_id)],
    notes: Annotated[SqlAlchemyNoteRepository, Depends(get_note_repository)],
) -> list[NoteHeadResponse]:
    """Without the strokes: together, the notes of a task could be too large for one answer."""
    heads = notes.list_heads(owner_id=user_id, task_id=task_id)
    return [NoteHeadResponse.from_domain(head) for head in heads]


@router.get("/{note_id}", response_model=NoteResponse)
def get_note(
    note_id: UUID,
    user_id: Annotated[UUID, Depends(get_current_user_id)],
    notes: Annotated[SqlAlchemyNoteRepository, Depends(get_note_repository)],
) -> NoteResponse:
    return NoteResponse.from_domain(GetNote(notes).execute(owner_id=user_id, note_id=note_id))


@router.put("/{note_id}", status_code=status.HTTP_204_NO_CONTENT)
def save_note(
    note_id: UUID,
    body: SaveNoteRequest,
    user_id: Annotated[UUID, Depends(get_current_user_id)],
    notes: Annotated[SqlAlchemyNoteRepository, Depends(get_note_repository)],
    tasks: Annotated[SqlAlchemyTaskRepository, Depends(get_task_repository)],
    settings: Annotated[Settings, Depends(get_app_settings)],
) -> None:
    SaveNote(notes, tasks, max_notes=settings.max_notes_per_user).execute(
        owner_id=user_id,
        note_id=note_id,
        task_id=body.task_id,
        version=body.version,
        strokes=[stroke.model_dump() for stroke in body.strokes],
    )


@router.delete("/{note_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_note(
    note_id: UUID,
    user_id: Annotated[UUID, Depends(get_current_user_id)],
    notes: Annotated[SqlAlchemyNoteRepository, Depends(get_note_repository)],
) -> None:
    """Deleting twice is harmless: the answer to the first request may have been lost."""
    notes.delete(owner_id=user_id, note_id=note_id)
