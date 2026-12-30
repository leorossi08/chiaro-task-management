import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { AppState } from "react-native";
import type { ReminderChoice } from "@/data/types";
import { useAccount, useSession } from "@/features/account/AccountProvider";
import { useProjectName } from "@/features/projects/ProjectSheets";
import { useLanguage } from "@/i18n";
import { formatDate, formatTime, hasTime } from "@/i18n/format";
import type { Permission } from "@/platform/notice";
import { notices } from "@/platform/notifications";
import { prefs } from "@/platform/prefs";
import { applyReminders, planReminders, REMINDER_CHOICES } from "./plan";

const KEY = "chiaro.reminders";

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
  const [usual, setUsual] = useState<ReminderChoice>(
    () => REMINDER_CHOICES.find((choice) => choice === prefs.get(KEY)) ?? "onTime",
  );
  const [permission, setPermission] = useState<Permission>("granted");
  const [exact, setExact] = useState(true);

  useEffect(() => {
    void notices.nameChannels({
      tasks: t("mobile.reminders.channel"),
      pomodoro: t("pomodoro.title"),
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
    // Nothing of an account may appear after it leaves the phone.
    if (phase === "signedOut") void applying(() => notices.clear());
  }, [phase]);

  const value = useMemo<ReminderSettings>(
    () => ({
      usual,
      setUsual(choice) {
        prefs.set(KEY, choice);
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

let queue: Promise<void> = Promise.resolve();

/** One at a time, in order, so that an older plan never wins over a newer one. */
function applying(work: () => Promise<void>): Promise<void> {
  queue = queue.then(work).catch(() => undefined);
  return queue;
}

/** Follows the local copy: changes made here and the ones downloaded from the site. */
export function ReminderScheduler() {
  const { t } = useTranslation();
  const language = useLanguage();
  const { tasks, projects, reminders } = useAccount();
  const { usual } = useReminders();
  const nameOf = useProjectName();

  const wanted = useMemo(
    () =>
      planReminders({
        tasks,
        chosen: reminders,
        usual,
        now: new Date(),
        describe(task, dueAt) {
          const date = new Date(dueAt);
          const day = formatDate(date, language);
          const when = hasTime(date) ? `${day} ${formatTime(date, language)}` : day;
          const project = projects.find(({ id }) => id === task.project_id) ?? null;
          return `${t("mobile.reminders.due", { when })} · ${nameOf(project)}`;
        },
      }),
    // nameOf only depends on t.
    [tasks, projects, reminders, usual, language, t],
  );

  useEffect(() => {
    void applying(() => applyReminders(notices, wanted));
  }, [wanted]);

  return null;
}
