import type { Store } from "@/data/store";
import type { Syncer } from "./syncer";

const AFTER_CHANGE_MS = 2_000;
const FIRST_RETRY_MS = 5_000;
const LAST_RETRY_MS = 5 * 60_000;

/**
 * Decides when to sync: on opening, on waking, shortly after a change, and again after a
 * failure, waiting twice as long each time.
 */
export function startAutoSync(
  store: Store,
  syncer: Syncer,
  onWake: (listener: () => void) => () => void,
): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let retry = FIRST_RETRY_MS;
  let stopped = false;

  const schedule = (ms: number) => {
    clearTimeout(timer);
    if (!stopped) timer = setTimeout(() => void run(), ms);
  };

  async function run() {
    clearTimeout(timer);
    await syncer.sync();
    const { problem } = syncer.state;
    if (problem === "offline" || problem === "server") {
      schedule(retry);
      retry = Math.min(retry * 2, LAST_RETRY_MS);
    } else {
      retry = FIRST_RETRY_MS;
      if (problem || stopped) return;
      if ((await store.nextToSend()) || (await store.notes.hasNew())) schedule(AFTER_CHANGE_MS);
    }
  }

  let seen = store.outgoing;
  const stopStore = store.subscribe(() => {
    if (store.outgoing === seen) return;
    seen = store.outgoing;
    if (!syncer.state.running) schedule(AFTER_CHANGE_MS);
  });
  const stopWake = onWake(() => {
    retry = FIRST_RETRY_MS;
    void run();
  });
  void run();

  return () => {
    stopped = true;
    clearTimeout(timer);
    stopStore();
    stopWake();
  };
}
