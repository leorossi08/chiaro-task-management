import type { RepeatChoice } from "@web/shared/lib/repeat";
import { expect, it } from "vitest";
import { changesBetween, cleanTags, copyTitle, repeatRule } from "./form";

const fields = { title: "a", description: "", status: "todo", due_at: null, tags: ["x"], repeat: null, reminders: null } as const;
const before = { ...fields, tags: [...fields.tags] };

it("sends only what changed", () => {
  expect(changesBetween(before, { ...before, tags: ["x"] })).toEqual({});
  expect(changesBetween(before, { ...before, title: "b", tags: [] })).toEqual({
    title: "b",
    tags: [],
  });
});

it("cleans tags like the API", () => {
  expect(cleanTags([" API ", "api", "", "Web"])).toEqual(["api", "web"]);
});

it("keeps the copy's title within the limit", () => {
  expect(copyTitle("Plano")).toBe("Plano (2)");
  expect(copyTitle("x".repeat(160))).toHaveLength(160);
});

it("keeps the monthly rule of a dragged task until its date or repetition is edited", () => {
  const due_at = new Date(2027, 0, 8, 10).toISOString();
  const dragged = { due_at, repeat: "monthly:5" };
  const choice: RepeatChoice = { kind: "monthly", weekdays: [] };
  expect(repeatRule(choice, due_at, dragged)).toBe("monthly:5");
  expect(repeatRule(choice, new Date(2027, 0, 9, 10).toISOString(), dragged)).toBe("monthly:9");
  expect(repeatRule({ kind: "daily", weekdays: [] }, due_at, dragged)).toBe("daily");
  expect(repeatRule(choice, null, dragged)).toBeNull();
});
