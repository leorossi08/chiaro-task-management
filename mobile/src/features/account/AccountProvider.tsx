import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { useTranslation } from "react-i18next";
import { session } from "@/currentSession";
import type { OutboxItem } from "@/data/store";
import type { Project, ReminderChoice, Task } from "@/data/types";
import { prefs } from "@/platform/prefs";
import type { Account } from "@/session";
import type { SyncState } from "@/sync/syncer";
import { useToast } from "@/ui/Toast";

const PROJECT_KEY = "chiaro.project";

interface LocalData {
  projects: Project[];
  tasks: Task[];
  outbox: OutboxItem[];
  /** The reminder of the tasks without one of their own. */
  usualReminder: ReminderChoice;
  syncedAt: string | null;
}

export interface AccountData extends LocalData, Account {
  sync: SyncState;
  /** The project on the board. Null only before the first download. */
  project: Project | null;
  selectProject: (id: string) => void;
}

const Context = createContext<AccountData | null>(null);

export const useSession = () => useSyncExternalStore(session.subscribe, () => session.state);

/** Whether the local copy of the account in use was already read. */
export function useAccountReady(): boolean {
  const { account } = useSession();
  return useContext(Context)?.store === account?.store;
}

export function useAccount(): AccountData {
  const value = useContext(Context);
  if (!value) throw new Error("useAccount needs a signed-in account");
  return value;
}

export function AccountProvider({ children }: { children: ReactNode }) {
  const { phase, account } = useSession();
  const { t } = useTranslation();
  const showToast = useToast();
  const [latest, setLatest] = useState<AccountData | null>(null);

  useEffect(() => {
    session.onLost = (count) => showToast({ text: t("mobile.sync.lost", { count }) });
  }, [showToast, t]);

  useEffect(() => {
    if (phase === "signedOut") prefs.remove(PROJECT_KEY);
  }, [phase]);

  return (
    <Context.Provider value={latest}>
      {account ? <Loader key={account.user.id} account={account} onChange={setLatest} /> : null}
      {children}
    </Context.Provider>
  );
}

/** Reads the local copy again at each change and passes it to the screens. */
function Loader(props: { account: Account; onChange: (data: AccountData) => void }) {
  const { account, onChange } = props;
  const { store, syncer } = account;
  const [data, setData] = useState<LocalData | null>(null);
  const [selected, setSelected] = useState(() => prefs.get(PROJECT_KEY));
  const sync = useSyncExternalStore(syncer.subscribe, () => syncer.state);

  useEffect(() => {
    let current = true;
    const load = async () => {
      const revision = store.revision;
      const [projects, tasks, outbox, usualReminder, syncedAt] = await Promise.all([
        store.projects(),
        store.tasks(),
        store.outbox(),
        store.usualReminder(),
        store.meta("synced_at"),
      ]);
      // A newer change already asked for another reading.
      if (current && revision === store.revision) {
        setData({ projects, tasks, outbox, usualReminder, syncedAt });
      }
    };
    // The account may be closed during a reading. There is nothing left to show then.
    const reload = () => void load().catch(() => undefined);
    reload();
    const stop = store.subscribe(reload);
    return () => {
      current = false;
      stop();
    };
  }, [store]);

  const value = useMemo<AccountData | null>(() => {
    if (!data) return null;
    const project = data.projects.find(({ id }) => id === selected) ?? data.projects[0] ?? null;
    const selectProject = (id: string) => {
      prefs.set(PROJECT_KEY, id);
      setSelected(id);
    };
    return { ...account, ...data, sync, project, selectProject };
  }, [account, data, sync, selected]);

  useEffect(() => {
    if (value) onChange(value);
  }, [value, onChange]);

  return null;
}
