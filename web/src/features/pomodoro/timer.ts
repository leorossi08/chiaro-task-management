import { newId } from "../../shared/lib/id";

export type Phase = "focus" | "shortBreak" | "longBreak";

export const DURATIONS: Record<Phase, number> = {
  focus: 25 * 60_000,
  shortBreak: 5 * 60_000,
  longBreak: 15 * 60_000,
};

export interface TimerState {
  phase: Phase;
  /** Set while running. Storing the end time keeps the count right in background tabs. */
  endsAt: number | null;
  /** Time left while paused. */
  remaining: number;
  focusDone: number;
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
  return { ...state, endsAt: null, remaining: DURATIONS[state.phase] };
}

/** Moves to the next phase, paused. Only a completed focus counts towards the long break. */
export function advance(state: TimerState, completed: boolean): TimerState {
  const focusDone = state.focusDone + (completed && state.phase === "focus" ? 1 : 0);
  let phase: Phase = "focus";
  if (state.phase === "focus") {
    phase = completed && focusDone % 4 === 0 ? "longBreak" : "shortBreak";
  }
  return { phase, endsAt: null, remaining: DURATIONS[phase], focusDone };
}

export function formatTime(ms: number): string {
  const seconds = Math.ceil(ms / 1000);
  const two = (value: number) => String(value).padStart(2, "0");
  return `${two(Math.floor(seconds / 60))}:${two(seconds % 60)}`;
}
