import { PROJECT_TEMPLATES } from "@web/shared/lib/projectTemplates";
import { expect, it } from "vitest";
import { Store } from "@/data/store";
import { nodeDb } from "@/test/nodeDb";
import { projectOps } from "./fromTemplate";

const at = "2027-01-03T12:00:00.000Z";
const travel = PROJECT_TEMPLATES["pt-BR"][0]!;

function ids() {
  let last = 0;
  return () => `id${++last}`;
}

it("creates the project with its tasks, in order, and queues everything", async () => {
  const store = await Store.open(nodeDb());
  await store.write(...projectOps("Férias", travel, ids(), at));
  expect(await store.projects()).toMatchObject([{ id: "id1", name: "Férias" }]);
  const tasks = await store.tasks();
  expect(tasks.map(({ title }) => title)).toEqual(travel.tasks);
  expect(tasks.every((task) => task.project_id === "id1" && task.status === "todo")).toBe(true);
  expect((await store.outbox()).map(({ op }) => op.type)).toEqual([
    "project.create",
    ...travel.tasks.map(() => "task.create"),
  ]);
});

it("creates only the project without a template", () => {
  expect(projectOps("Férias", null, ids(), at)).toHaveLength(1);
});
