import { expect, it } from "vitest";
import { task } from "@/test/fakeApi";
import { finishOp } from "./column";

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
