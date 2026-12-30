import { expect, it } from "vitest";
import { changesBetween, cleanTags, copyTitle } from "./form";

const fields = { title: "a", description: "", status: "todo", due_at: null, tags: ["x"], repeat: null, reminder: null } as const;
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
