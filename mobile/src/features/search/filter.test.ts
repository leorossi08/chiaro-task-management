import { expect, it } from "vitest";
import { task } from "@/test/fakeApi";
import { filterTasks, NO_FILTERS, type Filters } from "./filter";

const now = new Date("2027-01-10T12:00:00Z");
const tasks = [
  task({ id: "b", title: "Comprar café", tags: ["casa"], created_at: "2027-01-01T00:00:00Z" }),
  task({
    id: "a",
    title: "API",
    description: "Revisar o **plano**",
    due_at: "2027-01-09T12:00:00Z",
    created_at: "2027-01-02T00:00:00Z",
  }),
  task({ id: "c", title: "Zelar", due_at: "2027-01-08T12:00:00Z", status: "done" }),
];
const find = (filters: Partial<Filters>) =>
  filterTasks(tasks, { ...NO_FILTERS, ...filters }, now).map(({ id }) => id);

it("searches title, details and tags, with or without accents", () => {
  expect(find({ search: " CAFE " })).toEqual(["b"]);
  expect(find({ search: "plano" })).toEqual(["a"]);
  expect(find({ search: "casa" })).toEqual(["b"]);
  expect(find({ search: "nada" })).toEqual([]);
});

it("filters by tag and by overdue", () => {
  expect(find({ tag: "casa" })).toEqual(["b"]);
  expect(find({ overdue: true })).toEqual(["a"]);
});

it("sorts like the site", () => {
  expect(find({})).toEqual(["b", "a", "c"]);
  expect(find({ sort: "due_asc" })).toEqual(["c", "a", "b"]);
  expect(find({ sort: "due_desc" })).toEqual(["a", "c", "b"]);
  expect(find({ sort: "title_asc" })).toEqual(["a", "b", "c"]);
  expect(find({ sort: "created_desc" })[0]).toBe("a");
});
