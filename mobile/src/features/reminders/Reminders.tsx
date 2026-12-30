import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { AppState } from "react-native";
import type { ReminderChoice } from "@/data/types";
import { useAccount, useSession } from "@/features/account/AccountProvider";
import { useLockEnabled } from "@/features/lock/LockGate";
import { useLanguage } from "@/i18n";
import type { Permission } from "@/platform/notice";
import { notices } from "@/platform/notifications";
import { clearReminders, refreshReminders, usualReminder } from "./refresh";

interface ReminderSettings {
  /** For the tasks without a choice of their own. */
  usual: ReminderChoice;
  setUsual: (choice: ReminderChoice) => void;
  permission: Permission;
  exact: boolean;
  /** Shows Android's question, once. After a refusal only the phone's settings can undo it. */
  ask: () => Promise<void>;
  askExact: () => Promise<void>;
}

const Context = createContext<ReminderSettings | null>(null);

export function useReminders(): ReminderSettings {
  const value = useContext(Context);
  if (!value) throw new Error("useReminders needs RemindersProvider");
  return value;
}

export function RemindersProvider({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const { phase } = useSession();
  const [usual, setUsual] = useState(usualReminder.get);
  const [permission, setPermission] = useState<Permission>("granted");
  const [exact, setExact] = useState(true);

  useEffect(() => {
    void notices.nameChannels({
      tasks: t("mobile.reminders.channel"),
      pomodoro: t("pomodoro.title"),
    });
    void notices.nameButtons({
      finish: t("mobile.reminders.finish"),
      snooze: t("mobile.reminders.snooze"),
    });
  }, [t]);

  useEffect(() => {
    // The person may change this in the phone's settings and come back.
    const check = () => {
      void notices.permission().then(setPermission);
      void notices.exact().then(setExact);
    };
    check();
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") check();
    });
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (phase === "signedOut") void clearReminders();
  }, [phase]);

  const value = useMemo<ReminderSettings>(
    () => ({
      usual,
      setUsual(choice) {
        usualReminder.set(choice);
        setUsual(choice);
      },
      permission,
      exact,
      ask: async () => {
        if ((await notices.permission()) === "ask") setPermission(await notices.ask());
      },
      askExact: async () => {
        await notices.askExact();
        setExact(await notices.exact());
      },
    }),
    [usual, permission, exact],
  );

  return <Context.Provider value={value}>{children}</Context.Provider>;
}

/** Follows the local copy: changes made here and the ones downloaded from the site. */
export function ReminderScheduler() {
  const language = useLanguage();
  const { store, tasks, projects, reminders } = useAccount();
  const { usual } = useReminders();
  const locked = useLockEnabled();
  useEffect(() => {
    void refreshReminders(store);
  }, [store, tasks, projects, reminders, usual, locked, language]);
  return null;
}
