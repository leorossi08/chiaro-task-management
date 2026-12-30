import type { Op } from "../data/ops";
import { toApiCall } from "../data/ops";
import type { Store } from "../data/store";
import type { Snapshot, User } from "../data/types";
import { ApiError, type Send } from "./api";
import { syncNotes } from "./notes";

export type SyncProblem = "offline" | "server" | "login" | "outdated";

export interface SyncState {
  running: boolean;
  problem: SyncProblem | null;
}

export interface SyncEvents {
  onUser?: (user: User) => void;
  /** Changes to a task that was deleted on the site, which wins. */
  onLost?: (count: number) => void;
}

function problemOf(err: unknown): SyncProblem {
  if (!(err instanceof ApiError)) return "server";
  if (err.status === 0) return "offline";
  if (err.status === 401) return "login";
  return err.status === 426 ? "outdated" : "server";
}

const REMOVALS = new Set<Op["type"]>(["task.delete", "task.restore", "task.purge"]);

/** Sends the queue in order, then downloads the complete list. One run at a time. */
export class Syncer {
  private readonly store: Store;
  private readonly send: Send;
  private readonly events: SyncEvents;
  private current: Promise<void> | null = null;
  private again = false;
  private stopped = false;
  private readonly listeners = new Set<() => void>();
  state: SyncState = { running: false, problem: null };

  constructor(store: Store, send: Send, events: SyncEvents = {}) {
    this.store = store;
    this.send = send;
    this.events = events;
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  /** Asking during a run makes it go round once more, to include what changed meanwhile. */
  sync(): Promise<void> {
    if (this.stopped) return Promise.resolve();
    if (this.current) {
      this.again = true;
      return this.current;
    }
    this.current = this.run().finally(() => {
      this.current = null;
    });
    return this.current;
  }

  /** Waits for the request in progress, so nothing is written after the data is erased. */
  async stop(): Promise<void> {
    this.stopped = true;
    await this.current;
  }

  private async run(): Promise<void> {
    this.setState({ running: true, problem: this.state.problem });
    let problem: SyncProblem | null = null;
    try {
      do {
        this.again = false;
        await this.push();
        await this.pull();
        await syncNotes(this.store.notes, this.send, () => this.stopped);
      } while (this.again && !this.stopped);
    } catch (err) {
      problem = problemOf(err);
    }
    this.setState({ running: false, problem });
  }

  private async push(): Promise<void> {
    let lost = 0;
    for (;;) {
      const next = this.stopped ? null : await this.store.nextToSend();
      if (!next) break;
      const { seq, op } = next;
      try {
        await this.send(toApiCall(op));
        await this.store.sent(seq);
      } catch (err) {
        if (!(err instanceof ApiError) || !err.isRefusal) throw err;
        if (err.status !== 404 || op.type === "project.create" || op.type === "task.create") {
          await this.store.refused(seq, err.code);
        } else if (REMOVALS.has(op.type)) {
          await this.store.sent(seq); // Already done, by this phone or by the site.
        } else {
          lost += 1;
          // Only the edit of the project goes: tasks created in it still need a new home.
          if (op.type === "project.update") await this.store.sent(seq);
          else await this.store.discard(op.id);
        }
      }
    }
    if (lost > 0) this.events.onLost?.(lost);
  }

  private async pull(): Promise<void> {
    if (this.stopped) return;
    const etag = await this.store.meta("etag");
    const { status, data, etag: fresh } = await this.send<Snapshot>({
      path: "/sync",
      headers: etag ? { "If-None-Match": etag } : {},
    });
    if (this.stopped) return;
    const now = new Date().toISOString();
    if (status === 304) {
      await this.store.setMeta("synced_at", now);
      return;
    }
    await this.store.replaceWith(data, fresh, now);
    const { notes } = this.store;
    if (notes.lost > 0) this.events.onLost?.(notes.lost);
    notes.lost = 0;
    this.events.onUser?.(data.user);
  }

  private setState(state: SyncState) {
    this.state = state;
    this.listeners.forEach((listener) => listener());
  }
}
