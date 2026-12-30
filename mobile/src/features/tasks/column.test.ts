import { expect, it } from "vitest";
import { task } from "@/test/fakeApi";
import { finishOp, placeAt } from "./column";

const at = "2027-01-13T10:00:00.000Z";

it("finishes an open task, once", () => {
  const open = task({ id: "a" });
  const tasks = [
    open,
    task({ id: "b", status: "done" }),
    task({ id: "c", status: "done", project_id: "p2" }),
    task({ id: "d", deleted_at: at }),
  ];
  expect(finishOp(tasks, "a", at)).toEqual({
    type: "task.move",
    id: "a",
    at,
    status: "done",
    position: 1,
  });
  for (const id of ["b", "d", "missing"]) expect(finishOp(tasks, id, at)).toBeNull();
});

it("points after the cards the finger has passed, on the screen or above it", () => {
  expect(placeAt([50, 150, 250], 10)).toBe(0);
  expect(placeAt([50, 150, 250], 160)).toBe(2);
  expect(placeAt([50, 150, 250], 999)).toBe(3);
  expect(placeAt([null, null, 50, 150, null], 100)).toBe(3);
  expect(placeAt([null, null, 50, 150, null], 10)).toBe(2);
  expect(placeAt([], 10)).toBe(0);
});
