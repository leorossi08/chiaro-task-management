import { apiRequest } from "../../shared/lib/api";
import type { ReminderChoice } from "../../shared/lib/reminder";

export interface User {
  id: string;
  name: string;
  email: string;
  /** For the tasks without a reminder of their own. */
  reminder: ReminderChoice;
  created_at: string;
  updated_at: string;
}

export function getMe(): Promise<User> {
  return apiRequest<User>("/auth/me");
}

export function register(payload: {
  name: string;
  email: string;
  password: string;
}): Promise<User> {
  return apiRequest<User>("/auth/register", { method: "POST", body: payload });
}

export function login(payload: { email: string; password: string }): Promise<User> {
  return apiRequest<User>("/auth/login", { method: "POST", body: payload });
}

export function forgotPassword(payload: { email: string; language: string }): Promise<unknown> {
  return apiRequest<unknown>("/auth/password/forgot", { method: "POST", body: payload });
}

export function resetPassword(payload: { token: string; password: string }): Promise<void> {
  return apiRequest<void>("/auth/password/reset", { method: "POST", body: payload });
}

export function exportData(): Promise<unknown> {
  return apiRequest<unknown>("/auth/me/export");
}

export function deleteAccount(payload: { password: string }): Promise<void> {
  return apiRequest<void>("/auth/me", { method: "DELETE", body: payload });
}

export function logout(): Promise<void> {
  return apiRequest<void>("/auth/logout", { method: "POST" });
}

export function updateProfile(payload: {
  name?: string;
  reminder?: ReminderChoice;
}): Promise<User> {
  return apiRequest<User>("/auth/me", { method: "PATCH", body: payload });
}
