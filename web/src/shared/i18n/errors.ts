import type { TFunction } from "i18next";
import { ApiError } from "../lib/api";
import type { ptBR } from "./locales/pt-BR";

type ErrorCode = keyof typeof ptBR.errors;

const KNOWN_ERROR_CODES = new Set<string>([
  "invalid_email",
  "invalid_name",
  "invalid_password",
  "email_already_registered",
  "invalid_credentials",
  "too_many_attempts",
  "signups_closed",
  "invalid_focus_session",
  "focus_limit_reached",
  "task_limit_reached",
  "note_limit_reached",
  "note_too_long",
  "project_limit_reached",
  "project_not_found",
  "last_project",
  "invalid_project_name",
  "invalid_color",
  "wrong_password",
  "mfa_required",
  "mfa_code_required",
  "mfa_code_invalid",
  "mfa_expired",
  "mfa_locked",
  "mfa_unavailable",
  "mfa_on",
  "mfa_off",
  "mfa_not_started",
  "reset_link_invalid",
  "user_not_found",
  "auth_required",
  "session_invalid",
  "invalid_title",
  "invalid_description",
  "invalid_tag",
  "too_many_tags",
  "invalid_position",
  "invalid_page",
  "invalid_page_size",
  "task_not_found",
  "task_not_in_trash",
  "validation_error",
  "conflict",
  "unauthorized",
  "not_found",
  "network_error",
  "unknown_error",
]);

function isErrorCode(code: string): code is ErrorCode {
  return KNOWN_ERROR_CODES.has(code);
}

export function translateApiError(err: unknown, t: TFunction): string {
  if (err instanceof ApiError) {
    if (isErrorCode(err.code)) {
      return t(`errors.${err.code}`);
    }
    if (err.status === 401) return t("errors.unauthorized");
    if (err.status === 404) return t("errors.not_found");
    if (err.status === 409) return t("errors.conflict");
    if (err.status === 422) return t("errors.validation_error");
  }
  return t("errors.unknown_error");
}
