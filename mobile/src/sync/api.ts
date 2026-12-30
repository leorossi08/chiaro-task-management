export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    /** With `mfa_required`: what the code must be sent with. */
    readonly challenge: string | null = null,
  ) {
    super(code);
    this.name = "ApiError";
  }

  /**
   * The API understood the request and will not accept it. An answer without a code of ours
   * comes from something in between, such as the host during a deploy, and is worth retrying.
   */
  get isRefusal(): boolean {
    return (
      this.status >= 400 &&
      this.status < 500 &&
      ![401, 408, 426, 429].includes(this.status) &&
      this.code !== "unknown_error"
    );
  }
}

export interface ApiRequest {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  path: string;
  body?: unknown;
  headers?: Record<string, string>;
}

export interface ApiResponse<T> {
  status: number;
  etag: string | null;
  data: T;
}

export type Send = <T>(request: ApiRequest) => Promise<ApiResponse<T>>;

const TIMEOUT_MS = 20_000;

export function createSend(baseUrl: string, appVersion: string): Send {
  return async function send<T>({ method = "GET", path, body, headers }: ApiRequest) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      const response = await fetch(`${baseUrl}${path}`, {
        method,
        // The app signs in with a header. A cookie left by the sign-up would only get in the way.
        credentials: "omit",
        // The system's cache would answer the 304 by itself.
        cache: "no-store",
        signal: controller.signal,
        headers: {
          "X-App-Version": appVersion,
          ...(body === undefined ? {} : { "Content-Type": "application/json" }),
          ...headers,
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      if (!response.ok && response.status !== 304) {
        const payload = (await response.json().catch(() => null)) as {
          error?: unknown;
          challenge?: unknown;
        } | null;
        const code = typeof payload?.error === "string" ? payload.error : "unknown_error";
        const challenge = typeof payload?.challenge === "string" ? payload.challenge : null;
        throw new ApiError(response.status, code, challenge);
      }
      const empty = response.status === 204 || response.status === 304;
      return {
        status: response.status,
        etag: response.headers.get("ETag"),
        data: (empty ? undefined : await response.json()) as T,
      };
    } catch (err) {
      throw err instanceof ApiError ? err : new ApiError(0, "network_error");
    } finally {
      clearTimeout(timer);
    }
  };
}
