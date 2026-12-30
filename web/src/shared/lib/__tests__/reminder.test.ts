import { expect, it } from "vitest";
import { readLead, reminderOptions, reminderText, shownReminders, toggleReminder } from "../reminder";

it("turns times on and off, in order", () => {
  expect(toggleReminder([10, 1440], 60)).toEqual([10, 60, 1440]);
  expect(toggleReminder([10, 60], 10)).toEqual([60]);
});

it("offers the suggestions and what the person wrote", () => {
  expect(reminderOptions([45], true)).toEqual([0, 10, 45, 60, 1440]);
  expect(reminderOptions([2880], false)).toEqual([0, 1440, 2880]);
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
  expect(reminderText(1440, false)).toEqual({ key: "tasks.reminder.morning", count: 1 });
});
