import { expect, it } from "vitest";
import {
  needsHour,
  readLead,
  reminderText,
  reminderTime,
  shownReminders,
  toggleReminder,
} from "../reminder";

it("turns times on and off, in order", () => {
  expect(toggleReminder([10, 1440], 60)).toEqual([10, 60, 1440]);
  expect(toggleReminder([10, 60], 10)).toEqual([60]);
});

it("counts only whole days when there is no hour", () => {
  expect(shownReminders([10, 60, 1500], false)).toEqual([0, 1440]);
  expect(shownReminders([60, 10], true)).toEqual([10, 60]);
});

it.each([
  ["15", "minutes", 15],
  [" 2 ", "days", 2880],
  ["30", "days", 43200],
  ["31", "days", null],
  ["0", "hours", null],
  ["1.5", "hours", null],
  ["", "minutes", null],
] as const)("reads %s %s", (amount, unit, minutes) => {
  expect(readLead(amount, unit)).toBe(minutes);
});

it("names each time by its largest unit", () => {
  const texts = [0, 90, 120, 2880].map((minutes) => reminderText(minutes, true));
  expect(texts.map(({ key, count }) => [key.split(".").pop(), count])).toEqual([
    ["onTime", 0],
    ["minutes", 90],
    ["hours", 2],
    ["days", 2],
  ]);
  expect(reminderText(0, false).key).toBe("tasks.reminder.thatDay");
});

it("counts back from the hour, or from 9 in the morning when there is none", () => {
  const due = new Date(2027, 0, 4, 15, 0);
  expect(reminderTime(due, 90, true)).toEqual(new Date(2027, 0, 4, 13, 30));
  expect(reminderTime(due, 1440, false)).toEqual(new Date(2027, 0, 3, 9, 0));
  expect([0, 45, 60, 2880].map(needsHour)).toEqual([false, true, true, false]);
});
