import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, test } from "vitest";
import "../../i18n";
import { TonePicker } from "../TonePicker";

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

test("applies the chosen tone and remembers one for each theme", async () => {
  const user = userEvent.setup();
  const { dataset } = document.documentElement;
  render(<TonePicker />);

  // Only the tones of the theme in use are on the screen.
  await user.click(screen.getByRole("button", { name: /^(escuro|dark|scuro)$/i }));
  expect(screen.queryByRole("button", { name: /papel|paper|carta/i })).not.toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: /grafite|graphite|grafite/i }));
  expect(dataset.theme).toBe("dark");
  expect(dataset.tone).toBe("graphite");

  await user.click(screen.getByRole("button", { name: /^(claro|light|chiaro)$/i }));
  expect(screen.queryByRole("button", { name: /grafite|graphite/i })).not.toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: /papel|paper|carta/i }));
  expect(screen.getByRole("button", { name: /papel|paper|carta/i })).toHaveAttribute("aria-pressed", "true");
  expect(dataset.theme).toBe("light");
  expect(window.localStorage.getItem("chiaro.tone.light")).toBe("paper");

  await user.click(screen.getByRole("button", { name: /^(escuro|dark|scuro)$/i }));
  expect(dataset.tone).toBe("graphite");
});
