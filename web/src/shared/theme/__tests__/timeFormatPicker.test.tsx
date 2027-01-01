import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import i18n from "../../i18n";
import { formatDueDate } from "../../i18n/format";
import { getTimeFormat } from "../timeFormat";
import { TimeFormatPicker } from "../TimeFormatPicker";

describe("TimeFormatPicker", () => {
  beforeEach(async () => {
    window.localStorage.clear();
    await i18n.changeLanguage("pt-BR");
  });

  afterEach(cleanup);

  it("saves 24h or 12h preference and updates formatDueDate", async () => {
    const user = userEvent.setup();
    render(<TimeFormatPicker />);

    expect(getTimeFormat()).toBe("24h");
    await user.click(screen.getByRole("button", { name: /AM\/PM/ }));
    expect(getTimeFormat()).toBe("12h");
    expect(window.localStorage.getItem("chiaro.timeFormat")).toBe("12h");

    const sample = new Date();
    sample.setDate(sample.getDate() + 1);
    sample.setHours(16, 30, 0, 0);
    expect(formatDueDate(sample.toISOString(), "pt-BR")).toMatch(/04:30/);

    await user.click(screen.getByRole("button", { name: /24h/ }));
    expect(getTimeFormat()).toBe("24h");
    expect(formatDueDate(sample.toISOString(), "pt-BR")).toMatch(/16:30/);
  });
});
