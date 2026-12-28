import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, test } from "vitest";
import "../../i18n";
import { setTheme } from "../theme";
import { TonePicker } from "../TonePicker";

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

test("applies the chosen tone and remembers one for each theme", async () => {
  const user = userEvent.setup();
  const { dataset } = document.documentElement;
  render(<TonePicker />);

  await user.click(screen.getByRole("button", { name: /grafite|graphite|grafite/i }));
  expect(dataset.theme).toBe("dark");
  expect(dataset.tone).toBe("graphite");

  await user.click(screen.getByRole("button", { name: /papel|paper|carta/i }));
  expect(dataset.theme).toBe("light");
  expect(window.localStorage.getItem("chiaro.tone.light")).toBe("paper");

  setTheme("dark");
  expect(dataset.tone).toBe("graphite");
});
