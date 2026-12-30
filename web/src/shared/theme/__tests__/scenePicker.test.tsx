import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, test } from "vitest";
import "../../i18n";
import { ScenePicker } from "../ScenePicker";
import { applySavedTheme } from "../theme";

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

test("applies the chosen background animation and keeps it after a reload", async () => {
  const user = userEvent.setup();
  const { dataset } = document.documentElement;
  window.matchMedia ??= (() => ({ matches: false })) as unknown as typeof window.matchMedia;
  render(<ScenePicker />);

  await user.click(screen.getByRole("button", { name: /neve|snow/i }));
  expect(dataset.scene).toBe("snow");

  delete dataset.scene;
  applySavedTheme();
  expect(dataset.scene).toBe("snow");

  await user.click(screen.getByRole("button", { name: /nenhuma|none|nessuna/i }));
  expect(window.localStorage.getItem("chiaro.scene")).toBe("none");
});
