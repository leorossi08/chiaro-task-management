import { describe, expect, it } from "vitest";
import { COLUMN_END, dropPlace } from "../KanbanBoard";

describe("dropPlace", () => {
  it("keeps the place on screen when the whole column is shown in its order", () => {
    expect(dropPlace({ status: "todo", position: 1 }, "todo", true)).toEqual({
      status: "todo",
      position: 1,
    });
    expect(dropPlace({ status: "done", position: 0 }, "todo", true)).toEqual({
      status: "done",
      position: 0,
    });
  });

  it("with a filter or another order, sends the card to the real end of another column", () => {
    // On screen it is the first of the filtered cards, which is not the first of the column.
    expect(dropPlace({ status: "done", position: 0 }, "todo", false)).toEqual({
      status: "done",
      position: COLUMN_END,
    });
  });

  it("with a filter or another order, does not reorder inside the same column", () => {
    expect(dropPlace({ status: "todo", position: 0 }, "todo", false)).toBeNull();
  });
});
