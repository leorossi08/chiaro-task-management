import type { User } from "../data/types";
import { ApiError, type ApiRequest, type ApiResponse, type Send } from "./api";

/** What stays in the phone's vault. The password is never part of it. */
export interface Credentials {
  user: User;
  /** Both null after the API refuses the key: the tasks stay, waiting for a new sign-in. */
  access: string | null;
  key: string | null;
  refusedAt?: string;
}

export interface Vault {
  read(): Promise<Credentials | null>;
  write(credentials: Credentials): Promise<void>;
  clear(): Promise<void>;
}

export interface DeviceSession {
  user: User;
  access_token: string;
  key: string;
}

export const pickUser = ({ id, name, email }: User): User => ({ id, name, email });

export function toCredentials(session: DeviceSession): Credentials {
  return { user: pickUser(session.user), access: session.access_token, key: session.key };
}

/** Adds the access to each request and renews it, without asking for the password. */
export class Access {
  private renewing: Promise<string> | null = null;

  constructor(
    private readonly send: Send,
    private readonly vault: Vault,
    private credentials: Credentials,
    private readonly onRefused: (credentials: Credentials) => void,
  ) {}

  authed: Send = async <T>(request: ApiRequest): Promise<ApiResponse<T>> => {
    const used = this.credentials.access;
    if (!used) throw new ApiError(401, "session_invalid");
    try {
      return await this.sendWith<T>(request, used);
    } catch (err) {
      if (!(err instanceof ApiError) || err.status !== 401) throw err;
      // Another request may have renewed while this one was on its way.
      const current = this.credentials.access;
      const fresh = current && current !== used ? current : await this.renew();
      return this.sendWith<T>(request, fresh);
    }
  };

  private sendWith<T>(request: ApiRequest, access: string) {
    const headers = { ...request.headers, Authorization: `Bearer ${access}` };
    return this.send<T>({ ...request, headers });
  }

  /** One at a time: the key changes at each use, and an old one disconnects the phone. */
  private renew(): Promise<string> {
    this.renewing ??= this.swapKey().finally(() => {
      this.renewing = null;
    });
    return this.renewing;
  }

  private async swapKey(): Promise<string> {
    const { user, key } = this.credentials;
    try {
      const { data } = await this.send<DeviceSession>({
        method: "POST",
        path: "/auth/device-sessions/renew",
        body: { key },
      });
      // Saved before the first use, because using it makes the API forget the previous key.
      await this.save(toCredentials(data));
      return data.access_token;
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        const refusedAt = new Date().toISOString();
        await this.save({ user, access: null, key: null, refusedAt });
        this.onRefused(this.credentials);
      }
      throw err;
    }
  }

  private async save(credentials: Credentials) {
    await this.vault.write(credentials);
    this.credentials = credentials;
  }
}
