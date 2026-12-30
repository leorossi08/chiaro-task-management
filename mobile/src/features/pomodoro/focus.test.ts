import { DURATIONS, initialState, pause } from "@web/features/pomodoro/timer";
import { expect, it } from "vitest";
import { begin, finish, parseTimer } from "./focus";

const now = Date.parse("2027-01-10T12:00:00Z");

it("records a focus once, at the hour it ended, through pauses", () => {
  let ids = 0;
  const newId = () => `f${++ids}`;
  const paused = pause(begin(initialState, now, "p1", newId), now + 60_000);
  const running = begin(paused, now + 120_000, "p2", newId);
  const { next, op } = finish(running);
  expect(op).toEqual({
    type: "focus.record",
    id: "f1",
    at: "2027-01-10T12:26:00.000Z",
    project_id: "p2",
    seconds: 1500,
  });
  expect(next).toMatchObject({ phase: "shortBreak", endsAt: null, focusDone: 1 });
  expect(finish(begin(next, now, null, newId)).op).toBeNull();
});

it("survives a saved timer it cannot read", () => {
  expect(parseTimer(null)).toBe(initialState);
  expect(parseTimer("{")).toBe(initialState);
  expect(parseTimer('{"phase":"nap","remaining":1}')).toBe(initialState);
  const saved = { ...initialState, remaining: DURATIONS.focus - 1 };
  expect(parseTimer(JSON.stringify(saved))).toEqual(saved);
});
