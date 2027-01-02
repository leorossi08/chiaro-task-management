import type { Db } from "./data/db";
import { Store } from "./data/store";
import type { User } from "./data/types";
import {
  Access,
  pickUser,
  toCredentials,
  type Credentials,
  type DeviceSession,
  type Vault,
} from "./sync/access";
import type { Send } from "./sync/api";
import { startAutoSync } from "./sync/autoSync";
import { Syncer } from "./sync/syncer";

/** After this long without access, the copy on the phone is erased. The privacy notice says so. */
const KEEP_WITHOUT_ACCESS_MS = 30 * 24 * 60 * 60 * 1000;

export interface Account {
  user: User;
  store: Store;
  syncer: Syncer;
  /** Requests with this phone's access. */
  send: Send;
  /** The API refused the phone's key: the tasks stay, but nothing is sent until a new sign-in. */
  needsLogin: boolean;
}

export type SessionState =
  | { phase: "loading" | "signedOut"; account: null }
  | { phase: "ready"; account: Account };

export interface Platform {
  send: Send;
  vault: Vault;
  openDatabase(userId: string): Promise<Db>;
  deleteDatabase(userId: string): Promise<void>;
  onWake(listener: () => void): () => void;
}

export class Session {
  private readonly platform: Platform;
  private readonly listeners = new Set<() => void>();
  private stopAutoSync: () => void = () => undefined;
  private booting: Promise<void> | null = null;
  state: SessionState = { phase: "loading", account: null };
  /** Changes to tasks that were deleted on the site. */
  onLost: (count: number) => void = () => undefined;

  constructor(platform: Platform) {
    this.platform = platform;
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  /** Once. What Android starts with the app closed may come before or after the screens. */
  boot(): Promise<void> {
    this.booting ??= this.readSaved();
    return this.booting;
  }

  private async readSaved(): Promise<void> {
    const saved = await this.platform.vault.read();
    if (!saved) return this.setState({ phase: "signedOut", account: null });
    const { refusedAt, user } = saved;
    if (refusedAt && Date.now() - Date.parse(refusedAt) > KEEP_WITHOUT_ACCESS_MS) {
      await this.platform.deleteDatabase(user.id).catch(() => undefined);
      await this.platform.vault.clear();
      return this.setState({ phase: "signedOut", account: null });
    }
    await this.start(saved);
  }

  /** Rejects with `mfa_required` and a challenge when a code is also needed. */
  login(email: string, password: string): Promise<void> {
    return this.connect("/auth/device-sessions", { email: email.trim(), password });
  }

  verifyLogin(challenge: string, code: string): Promise<void> {
    return this.connect("/auth/device-sessions/verify", { challenge, code });
  }

  private async connect(path: string, body: Record<string, string>): Promise<void> {
    const { data } = await this.platform.send<DeviceSession>({ method: "POST", path, body });
    const credentials = toCredentials(data);
    // Signing in again keeps the tasks and what was waiting to be sent.
    const previous = this.state.account;
    if (previous) await this.stop(previous);
    if (previous && previous.user.id !== credentials.user.id) await this.erase(previous);
    await this.platform.vault.write(credentials);
    await this.start(credentials, previous?.user.id === credentials.user.id ? previous.store : null);
  }

  /** Sends the link to finish signing up, on the site. The person signs in here afterwards. */
  async register(email: string, language: string): Promise<void> {
    const body = { email: email.trim(), language };
    await this.platform.send({ method: "POST", path: "/auth/register", body });
  }

  async forgotPassword(email: string, language: string): Promise<void> {
    const body = { email: email.trim(), language };
    await this.platform.send({ method: "POST", path: "/auth/password/forgot", body });
  }

  /** Erases everything from the phone, with or without internet. */
  async logout(): Promise<void> {
    const { account } = this.state;
    if (!account) return;
    this.setState({ phase: "loading", account: null });
    await this.stop(account);
    if (!account.needsLogin) {
      // Without internet the key dies by itself: it no longer exists anywhere but the server.
      await account
        .send({ method: "DELETE", path: "/auth/device-sessions" })
        .catch(() => undefined);
    }
    await this.erase(account);
    this.setState({ phase: "signedOut", account: null });
  }

  /** Needs internet. Nothing leaves the phone before the server confirms. */
  async deleteAccount(password: string, code?: string): Promise<void> {
    const { account } = this.state;
    if (!account) return;
    await account.send({ method: "DELETE", path: "/auth/me", body: { password, code } });
    this.setState({ phase: "loading", account: null });
    await this.stop(account);
    await this.erase(account);
    this.setState({ phase: "signedOut", account: null });
  }

  private async start(credentials: Credentials, open: Store | null = null): Promise<void> {
    const { platform } = this;
    const store = open ?? (await Store.open(await platform.openDatabase(credentials.user.id)));
    const access = new Access(platform.send, platform.vault, credentials, () =>
      this.update({ needsLogin: true }),
    );
    const syncer = new Syncer(store, access.authed, {
      onUser: (user) => this.update({ user: pickUser(user) }),
      onLost: (count) => this.onLost(count),
    });
    const { user, key } = credentials;
    const account = { user, store, syncer, send: access.authed, needsLogin: key === null };
    this.setState({ phase: "ready", account });
    this.stopAutoSync = startAutoSync(store, syncer, platform.onWake);
  }

  private async stop({ syncer }: Account) {
    this.stopAutoSync();
    await syncer.stop();
  }

  private async erase({ store, user }: Account) {
    await store.close();
    await this.platform.deleteDatabase(user.id);
    await this.platform.vault.clear();
  }

  private update(changes: Partial<Account>) {
    const { account } = this.state;
    if (account) this.setState({ phase: "ready", account: { ...account, ...changes } });
  }

  private setState(state: SessionState) {
    this.state = state;
    this.listeners.forEach((listener) => listener());
  }
}
