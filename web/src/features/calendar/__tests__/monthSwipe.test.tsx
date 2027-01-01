import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import i18n from "../../../shared/i18n";
import { MonthView } from "../MonthView";

function touchPointer(type: string, clientX: number, clientY = 200) {
  const ev = new MouseEvent(type, { bubbles: true, clientX, clientY });
  Object.defineProperty(ev, "pointerType", { value: "touch" });
  Object.defineProperty(ev, "isPrimary", { value: true });
  Object.defineProperty(ev, "pointerId", { value: 1 });
  return ev;
}

describe("MonthView mobile swipe", () => {
  beforeEach(async () => {
    await i18n.changeLanguage("pt-BR");
  });

  afterEach(cleanup);

  it("swipes left for next month and right for previous month on touch", () => {
    render(
      <MonthView
        selected="2026-12-31"
        onSelect={vi.fn()}
        calendar={{
          tasks: [],
          error: null,
          reload: vi.fn(),
          moveTo: vi.fn(),
          reschedule: vi.fn(),
          duplicate: vi.fn(),
          remove: vi.fn(),
        }}
        projects={[]}
        onEdit={vi.fn()}
        onDetails={vi.fn()}
      />,
    );

    const heading = () => screen.getByRole("heading", { level: 2 }).textContent?.toLowerCase();
    expect(heading()).toContain("dezembro de 2026");

    const grid = document.querySelector("[data-month-grid]")!;
    // Swipe left -> next month (January 2027)
    fireEvent(grid, touchPointer("pointerdown", 280));
    fireEvent(grid, touchPointer("pointermove", 180));
    fireEvent(grid, touchPointer("pointerup", 180));
    expect(heading()).toContain("janeiro de 2027");

    // Swipe right -> previous month (December 2026)
    fireEvent(grid, touchPointer("pointerdown", 120));
    fireEvent(grid, touchPointer("pointermove", 240));
    fireEvent(grid, touchPointer("pointerup", 240));
    expect(heading()).toContain("dezembro de 2026");
  });
});
