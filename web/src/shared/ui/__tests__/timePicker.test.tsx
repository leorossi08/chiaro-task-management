import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import i18n from "../../i18n";
import { formatDisplayTime, TimePicker } from "../TimePicker";

function Harness({ initial = "" }: { initial?: string }) {
  const [value, setValue] = useState(initial);
  return (
    <div>
      <TimePicker id="t" label="Hora" value={value} onChange={setValue} />
      <output data-testid="raw">{value}</output>
    </div>
  );
}

describe("TimePicker", () => {
  beforeEach(async () => {
    window.localStorage.clear();
    await i18n.changeLanguage("pt-BR");
  });

  afterEach(cleanup);

  it("changes hours and minutes with arrows and wraps cleanly", async () => {
    const user = userEvent.setup();
    render(<Harness initial="23:59" />);

    await user.click(screen.getByRole("button", { name: "Hora" }));
    await user.click(screen.getByRole("button", { name: "Aumentar hora" }));
    expect(screen.getByTestId("raw").textContent).toBe("00:59");

    await user.click(screen.getByRole("button", { name: "Aumentar minuto" }));
    expect(screen.getByTestId("raw").textContent).toBe("00:00");

    await user.click(screen.getByRole("button", { name: "Diminuir minuto" }));
    expect(screen.getByTestId("raw").textContent).toBe("00:59");
  });

  it("switches between 24h and AM/PM while keeping 24h canonical value", async () => {
    const user = userEvent.setup();
    render(<Harness initial="16:30" />);

    expect(formatDisplayTime("16:30", "24h")).toBe("16:30");
    expect(formatDisplayTime("16:30", "12h")).toBe("04:30 PM");

    await user.click(screen.getByRole("button", { name: "Hora" }));
    await user.click(screen.getByRole("button", { name: "AM/PM" }));

    expect(screen.getByRole("button", { name: "PM" }).getAttribute("aria-pressed")).toBe("true");
    await user.click(screen.getByRole("button", { name: "AM" }));
    expect(screen.getByTestId("raw").textContent).toBe("04:30");
  });

  it("supports vertical dragging on the hour and minute wheels", async () => {
    const user = userEvent.setup();
    render(<Harness initial="10:15" />);

    await user.click(screen.getByRole("button", { name: "Hora" }));
    const hourWheel = screen.getByRole("spinbutton", { name: "Hora" });

    const pointerEvent = (type: string, clientY: number) => {
      const ev = new MouseEvent(type, { bubbles: true, clientY, button: 0 });
      Object.defineProperty(ev, "pointerId", { value: 1 });
      return ev;
    };

    fireEvent(hourWheel, pointerEvent("pointerdown", 200));
    fireEvent(hourWheel, pointerEvent("pointermove", 140)); // -60px -> +2 steps
    fireEvent(hourWheel, pointerEvent("pointerup", 140));

    expect(screen.getByTestId("raw").textContent).toBe("12:15");
  });

  it("clears the chosen time", async () => {
    const user = userEvent.setup();
    render(<Harness initial="08:00" />);

    await user.click(screen.getByRole("button", { name: "Limpar horário" }));
    expect(screen.getByTestId("raw").textContent).toBe("");
  });
});
