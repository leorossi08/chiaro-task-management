import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { I18nextProvider } from "react-i18next";
import { beforeEach, describe, expect, it } from "vitest";
import i18n, { changeAppLanguage } from "../../i18n";
import { FontSizePicker } from "../FontSizePicker";
import { applySavedTheme } from "../theme";

describe("FontSizePicker", () => {
  beforeEach(async () => {
    window.localStorage.clear();
    delete document.documentElement.dataset.fontSize;
    Object.defineProperty(window, "matchMedia", {
      writable: true,
      value: () => ({ matches: false }),
    });
    await changeAppLanguage("pt-BR");
  });

  it("changes root font size preset and persists across reloads", async () => {
    const user = userEvent.setup();
    render(
      <I18nextProvider i18n={i18n}>
        <FontSizePicker />
      </I18nextProvider>,
    );

    const smallBtn = screen.getByRole("button", { name: "Pequena" });
    const mediumBtn = screen.getByRole("button", { name: "Padrão" });
    expect(mediumBtn).toHaveAttribute("aria-pressed", "true");

    await user.click(smallBtn);
    expect(smallBtn).toHaveAttribute("aria-pressed", "true");
    expect(document.documentElement.dataset.fontSize).toBe("small");
    expect(window.localStorage.getItem("chiaro.fontSize")).toBe("small");

    delete document.documentElement.dataset.fontSize;
    applySavedTheme();
    expect(document.documentElement.dataset.fontSize).toBe("small");
  });
});
