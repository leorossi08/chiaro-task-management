import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import i18n from "../../../shared/i18n/index";
import { ColumnColorPicker } from "../ColumnColorPicker";

function setup(color: string | null = null) {
  const onChange = vi.fn();
  render(<ColumnColorPicker status="todo" label="A fazer" color={color} onChange={onChange} />);
  return { onChange, dot: screen.getByRole("button", { name: "Cor de A fazer" }) };
}

describe("ColumnColorPicker", () => {
  afterEach(cleanup);

  beforeEach(async () => {
    await i18n.changeLanguage("pt-BR");
  });

  it("opens from the dot, saves the chosen colour and closes", async () => {
    const { onChange, dot } = setup();
    expect(screen.queryByRole("group")).toBeNull();
    await userEvent.click(dot);
    await userEvent.click(screen.getByRole("button", { name: "A fazer: #f97316" }));
    expect(onChange).toHaveBeenCalledExactlyOnceWith("#f97316");
    expect(screen.queryByRole("group")).toBeNull();
    expect(dot).toHaveFocus();
  });

  it("closes without saving on Escape or a click outside", async () => {
    const { onChange, dot } = setup();
    await userEvent.click(dot);
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("group")).toBeNull();
    await userEvent.click(dot);
    await userEvent.click(document.body);
    expect(screen.queryByRole("group")).toBeNull();
    expect(onChange).not.toHaveBeenCalled();
  });

  it("offers the default colour only when another one is set", async () => {
    const { onChange, dot } = setup("#f97316");
    await userEvent.click(dot);
    await userEvent.click(screen.getByRole("button", { name: "Cor padrão" }));
    expect(onChange).toHaveBeenCalledExactlyOnceWith(null);
  });

  it("saves a custom colour once, even if the popover closes first", async () => {
    const { onChange, dot } = setup();
    await userEvent.click(dot);
    const input = screen.getByLabelText("Cor personalizada de A fazer");
    fireEvent.input(input, { target: { value: "#111111" } });
    fireEvent.input(input, { target: { value: "#123456" } });
    expect(onChange).not.toHaveBeenCalled();
    await userEvent.click(document.body);
    expect(onChange).toHaveBeenCalledExactlyOnceWith("#123456");
  });
});
