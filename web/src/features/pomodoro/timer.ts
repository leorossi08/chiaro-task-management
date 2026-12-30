import { newId } from "../../shared/lib/id";

export type Phase = "focus" | "shortBreak" | "longBreak";

export const DURATIONS: Record<Phase, number> = {
  focus: 25 * 60_000,
  shortBreak: 5 * 60_000,
  longBreak: 15 * 60_000,
};

export type Minutes = Record<Phase, number>;

/** The API refuses a focus longer than two hours. */
export const MAX_MINUTES: Minutes = { focus: 120, shortBreak: 60, longBreak: 60 };

export interface TimerState {
  phase: Phase;
  /** Set while running. Storing the end time keeps the count right in background tabs. */
  endsAt: number | null;
  /** Time left while paused. */
  remaining: number;
  focusDone: number;
  /** Minutes the person chose for each stage. A stage not in here keeps its usual length. */
  minutes?: Partial<Minutes>;
  /** Length of the current stage. It stays put if the minutes change halfway. */
  total?: number;
  /** Set when a focus starts. Tabs sharing the timer share it, so the focus is saved once. */
  focusId?: string;
  /** Project open when the focus was last started or resumed. */
  projectId?: string | null;
}

export const initialState: TimerState = {
  phase: "focus",
  endsAt: null,
  remaining: DURATIONS.focus,
  focusDone: 0,
};

export function minutesOf(state: TimerState, phase: Phase): number {
  return state.minutes?.[phase] ?? DURATIONS[phase] / 60_000;
}

export function stageLength(state: TimerState): number {
  return state.total ?? DURATIONS[state.phase];
}

/** True once the current stage has run at all, even if it is paused now. */
export function hasStarted(state: TimerState): boolean {
  return state.endsAt !== null || state.remaining < stageLength(state);
}

/** A stage already under way keeps its length; otherwise the new one shows right away. */
export function setMinutes(state: TimerState, phase: Phase, value: number): TimerState {
  if (!Number.isFinite(value)) return state;
  const whole = Math.min(MAX_MINUTES[phase], Math.max(1, Math.round(value)));
  const next = { ...state, minutes: { ...state.minutes, [phase]: whole } };
  return phase === state.phase && !hasStarted(state) ? reset(next) : next;
}

export function timeLeft(state: TimerState, now: number): number {
  return state.endsAt === null ? state.remaining : Math.max(0, state.endsAt - now);
}

export function start(
  state: TimerState,
  now: number,
  projectId: string | null = null,
): TimerState {
  const running = { ...state, endsAt: now + state.remaining };
  return state.phase === "focus"
    ? { ...running, focusId: state.focusId ?? newId(), projectId }
    : running;
}

export function pause(state: TimerState, now: number): TimerState {
  return { ...state, endsAt: null, remaining: timeLeft(state, now) };
}

export function reset(state: TimerState): TimerState {
  const total = minutesOf(state, state.phase) * 60_000;
  return { ...state, endsAt: null, remaining: total, total };
}

/** Moves to the next phase, paused. Only a completed focus counts towards the long break. */
export function advance(state: TimerState, completed: boolean): TimerState {
  const focusDone = state.focusDone + (completed && state.phase === "focus" ? 1 : 0);
  let phase: Phase = "focus";
  if (state.phase === "focus") {
    phase = completed && focusDone % 4 === 0 ? "longBreak" : "shortBreak";
  }
  const next: TimerState = { phase, endsAt: null, remaining: 0, focusDone, minutes: state.minutes };
  return reset(next);
}

export function formatTime(ms: number): string {
  const seconds = Math.ceil(ms / 1000);
  const two = (value: number) => String(value).padStart(2, "0");
  return `${two(Math.floor(seconds / 60))}:${two(seconds % 60)}`;
}
