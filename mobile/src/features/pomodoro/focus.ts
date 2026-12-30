import {
  advance,
  DURATIONS,
  initialState,
  stageLength,
  start,
  type TimerState,
} from "@web/features/pomodoro/timer";
import type { Op } from "@/data/ops";

/** The saved timer, or a new one when there is none or it cannot be read. */
export function parseTimer(saved: string | null): TimerState {
  try {
    const state = JSON.parse(saved ?? "null") as TimerState | null;
    if (state && state.phase in DURATIONS && typeof state.remaining === "number") return state;
  } catch {
    // Falls to a new timer.
  }
  return initialState;
}

/** The focus gets its id here, because the site's way of creating one needs a browser. */
export function begin(
  state: TimerState,
  now: number,
  projectId: string | null,
  newId: () => string,
): TimerState {
  const named = state.phase === "focus" ? { ...state, focusId: state.focusId ?? newId() } : state;
  return start(named, now, projectId);
}

/** The next phase, and the focus to record if one has just ended. */
export function finish(state: TimerState): { next: TimerState; op: Op | null } {
  const next = advance(state, true);
  if (state.phase !== "focus" || !state.focusId || state.endsAt === null) return { next, op: null };
  return {
    next,
    op: {
      type: "focus.record",
      id: state.focusId,
      // When it ended, even if the app was only opened later.
      at: new Date(state.endsAt).toISOString(),
      project_id: state.projectId ?? null,
      seconds: stageLength(state) / 1000,
    },
  };
}
