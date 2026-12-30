import * as timer from "@web/features/pomodoro/timer";
import type { TimerState } from "@web/features/pomodoro/timer";
import { randomUUID } from "expo-crypto";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useTranslation } from "react-i18next";
import { useAccount } from "@/features/account/AccountProvider";
import { useReminders } from "@/features/reminders/Reminders";
import { notices } from "@/platform/notifications";
import { onWake } from "@/platform/wake";
import { begin, finish, parseTimer } from "./focus";

const NOTICE_ID = "pomodoro";
const META_KEY = "pomodoro";

interface PomodoroValue {
  state: TimerState;
  running: boolean;
  left: number;
  toggle: () => void;
  reset: () => void;
  skip: () => void;
  setMinutes: (phase: timer.Phase, value: number) => void;
}

const Context = createContext<PomodoroValue | null>(null);

export function usePomodoro(): PomodoroValue {
  const value = useContext(Context);
  if (!value) throw new Error("usePomodoro needs PomodoroProvider");
  return value;
}

/**
 * Lives above the screens, so the timer goes on while the person uses the board. It keeps the
 * hour of the end, not a count, so it is right after the phone sleeps or the app is closed.
 */
export function PomodoroProvider({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const { store, project } = useAccount();
  const { ask } = useReminders();
  const [state, setState] = useState<TimerState | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const running = state !== null && state.endsAt !== null;

  useEffect(() => {
    let current = true;
    void store.meta(META_KEY).then((saved) => {
      if (current) setState(parseTimer(saved));
    });
    return () => {
      current = false;
    };
  }, [store]);

  const change = useCallback(
    (next: TimerState) => {
      setNow(Date.now());
      setState(next);
      void store.setMeta(META_KEY, JSON.stringify(next));
    },
    [store],
  );

  useEffect(() => {
    if (!running) return;
    const tick = () => setNow(Date.now());
    const interval = setInterval(tick, 500);
    const stopWake = onWake(tick);
    return () => {
      clearInterval(interval);
      stopWake();
    };
  }, [running]);

  useEffect(() => {
    if (!state || state.endsAt === null || now < state.endsAt) return;
    const { next, op } = finish(state);
    if (op) void store.write(op);
    change(next);
  }, [now, state, store, change]);

  const value = useMemo<PomodoroValue | null>(() => {
    if (!state) return null;
    const stopNotice = () => void notices.cancel(NOTICE_ID);
    return {
      state,
      running: state.endsAt !== null,
      left: timer.timeLeft(state, now),
      toggle() {
        const current = Date.now();
        if (state.endsAt !== null) {
          stopNotice();
          return change(timer.pause(state, current));
        }
        const next = begin(state, current, project?.id ?? null, randomUUID);
        change(next);
        const kind = state.phase === "focus" ? "focusDone" : "breakDone";
        const notice = {
          id: NOTICE_ID,
          at: new Date(current + state.remaining),
          title: t(`mobile.pomodoro.${kind}`),
          body: t(`mobile.pomodoro.${kind}Body`),
          link: "/pomodoro",
          channel: "pomodoro" as const,
        };
        void ask().then(() => notices.schedule(notice, ""));
      },
      reset() {
        stopNotice();
        change(timer.reset(state));
      },
      skip() {
        stopNotice();
        change(timer.advance(state, false));
      },
      // A stage under way keeps its length, so its notice stays as scheduled.
      setMinutes(phase, value) {
        change(timer.setMinutes(state, phase, value));
      },
    };
  }, [state, now, project?.id, change, ask, t]);

  return value ? <Context.Provider value={value}>{children}</Context.Provider> : null;
}
