export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly requestId: string | null;
  /** With `mfa_required`: what the code must be sent with. */
  readonly challenge: string | null;

  constructor(
    message: string,
    status: number,
    code = "unknown_error",
    requestId: string | null = null,
    challenge: string | null = null,
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.requestId = requestId;
    this.challenge = challenge;
  }
}

const API_BASE_URL =
  (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/+$/, "") ||
  // In production the API lives under /api on the same domain (see vercel.json).
  (import.meta.env.PROD ? "/api" : "http://localhost:8000");

const SESSION_EXPIRED_CODES = new Set(["session_invalid", "auth_required"]);
let onSessionExpired: (() => void) | null = null;

export function setSessionExpiredHandler(handler: (() => void) | null) {
  onSessionExpired = handler;
}

interface RequestOptions extends Omit<RequestInit, "body"> {
  body?: unknown;
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { body, headers, ...rest } = options;
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...rest,
      credentials: "include",
      headers: {
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...headers,
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError("network_error", 0, "network_error", null);
  }

  const requestId = response.headers.get("X-Request-ID");

  if (!response.ok) {
    let detail = "unknown_error";
    let code = "unknown_error";
    let challenge: string | null = null;
    try {
      const payload = (await response.json()) as {
        detail?: string | Array<{ msg?: string }>;
        error?: string;
        challenge?: string;
      };
      if (typeof payload.detail === "string") {
        detail = payload.detail;
      } else if (Array.isArray(payload.detail) && payload.detail[0]?.msg) {
        detail = payload.detail[0].msg;
      }
      if (typeof payload.error === "string") {
        code = payload.error;
      }
      challenge = payload.challenge ?? null;
    } catch {
      // Ignore non-JSON error responses
    }
    if (response.status === 401 && path !== "/auth/me" && SESSION_EXPIRED_CODES.has(code)) {
      onSessionExpired?.();
    }
    throw new ApiError(detail, response.status, code, requestId, challenge);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}
