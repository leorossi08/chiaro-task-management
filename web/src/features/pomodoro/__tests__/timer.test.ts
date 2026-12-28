import { describe, expect, it } from "vitest";
import { advance, DURATIONS, formatTime, initialState, pause, start, timeLeft } from "../timer";

describe("pomodoro timer", () => {
  it("counts from the end time and keeps the rest when paused", () => {
    const running = start(initialState, 1_000);
    expect(timeLeft(running, 61_000)).toBe(DURATIONS.focus - 60_000);
    expect(pause(running, 61_000).remaining).toBe(DURATIONS.focus - 60_000);
    expect(timeLeft(running, 10 * DURATIONS.focus)).toBe(0);
  });

  it("gives a long break after every fourth completed focus", () => {
    let state = initialState;
    const breaks: string[] = [];
    for (let i = 0; i < 4; i += 1) {
      state = advance(state, true);
      breaks.push(state.phase);
      state = advance(state, true);
    }
    expect(breaks).toEqual(["shortBreak", "shortBreak", "shortBreak", "longBreak"]);
  });

  it("identifies each focus once, even when paused", () => {
    const running = start(initialState, 0, "p1");
    expect(running.focusId).toBeTruthy();
    const resumed = start(pause(running, 1_000), 2_000, "p2");
    expect(resumed).toMatchObject({ focusId: running.focusId, projectId: "p2" });
    const rest = start(advance(resumed, true), 3_000);
    expect(rest.focusId).toBeUndefined();
    expect(start(advance(rest, true), 4_000).focusId).not.toBe(running.focusId);
  });

  it("does not count a skipped focus", () => {
    expect(advance(initialState, false).focusDone).toBe(0);
  });

  it("formats minutes and seconds", () => {
    expect(formatTime(DURATIONS.focus)).toBe("25:00");
    expect(formatTime(61_000)).toBe("01:01");
  });
});
