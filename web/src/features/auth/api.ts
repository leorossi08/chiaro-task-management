import { apiRequest } from "../../shared/lib/api";

export interface User {
  id: string;
  name: string;
  email: string;
  /** In minutes before the due date, for the tasks without a choice of their own. */
  reminders: number[];
  created_at: string;
  updated_at: string;
}

export function getMe(): Promise<User> {
  return apiRequest<User>("/auth/me");
}

/** Sends the link to finish signing up. The answer is the same whether or not the address has
 * an account. */
export function register(payload: { email: string; language: string }): Promise<void> {
  return apiRequest<void>("/auth/register", { method: "POST", body: payload });
}

export function confirmSignup(payload: {
  token: string;
  name: string;
  password: string;
}): Promise<User> {
  return apiRequest<User>("/auth/register/confirm", { method: "POST", body: payload });
}

export function login(payload: { email: string; password: string }): Promise<User> {
  return apiRequest<User>("/auth/login", { method: "POST", body: payload });
}

export function verifyLogin(payload: {
  challenge: string;
  code: string;
  trust_browser: boolean;
}): Promise<User> {
  return apiRequest<User>("/auth/login/verify", { method: "POST", body: payload });
}

export interface TwoFactor {
  /** False when the server has no key to encrypt the secrets with. */
  available: boolean;
  enabled_at: string | null;
  recovery_codes_left: number;
  trusted_browsers: { id: string; name: string; expires_at: string }[];
}

export interface TwoFactorSetup {
  secret: string;
  uri: string;
}

export function getTwoFactor(): Promise<TwoFactor> {
  return apiRequest<TwoFactor>("/auth/mfa");
}

export function startTwoFactor(payload: { password: string }): Promise<TwoFactorSetup> {
  return apiRequest<TwoFactorSetup>("/auth/mfa/setup", { method: "POST", body: payload });
}

export function enableTwoFactor(payload: { code: string }): Promise<{ recovery_codes: string[] }> {
  return apiRequest("/auth/mfa/enable", { method: "POST", body: payload });
}

export function disableTwoFactor(payload: { password: string; code: string }): Promise<void> {
  return apiRequest<void>("/auth/mfa/disable", { method: "POST", body: payload });
}

export function renewRecoveryCodes(payload: {
  password: string;
  code: string;
}): Promise<{ recovery_codes: string[] }> {
  return apiRequest("/auth/mfa/recovery-codes", { method: "POST", body: payload });
}

export function removeTrustedBrowser(id: string): Promise<void> {
  return apiRequest<void>(`/auth/mfa/trusted-browsers/${id}`, { method: "DELETE" });
}

export function forgotPassword(payload: { email: string; language: string }): Promise<unknown> {
  return apiRequest<unknown>("/auth/password/forgot", { method: "POST", body: payload });
}

export function resetPassword(payload: { token: string; password: string }): Promise<void> {
  return apiRequest<void>("/auth/password/reset", { method: "POST", body: payload });
}

/**
 * The notes come one at a time: all their strokes in one answer can pass the largest answer
 * the host sends. The file is the same as the full one from the API.
 */
export async function exportData(): Promise<unknown> {
  const data = await apiRequest<{ notes: { id: string }[] }>("/auth/me/export?notes=heads");
  const notes: unknown[] = [];
  for (const { id } of data.notes) notes.push(await apiRequest<unknown>(`/notes/${id}`));
  return { ...data, notes };
}

export function deleteAccount(payload: { password: string; code?: string }): Promise<void> {
  return apiRequest<void>("/auth/me", { method: "DELETE", body: payload });
}

export function logout(): Promise<void> {
  return apiRequest<void>("/auth/logout", { method: "POST" });
}

export function updateProfile(payload: {
  name?: string;
  reminders?: number[];
}): Promise<User> {
  return apiRequest<User>("/auth/me", { method: "PATCH", body: payload });
}
