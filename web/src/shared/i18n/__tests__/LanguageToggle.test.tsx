import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { I18nextProvider } from "react-i18next";
import { beforeEach, describe, expect, it } from "vitest";
import i18n, { STORAGE_KEY, changeAppLanguage } from "../index";
import { LanguageToggle } from "../LanguageToggle";

describe("LanguageToggle", () => {
  beforeEach(async () => {
    window.localStorage.clear();
    await changeAppLanguage("pt-BR");
  });

  it("switches language on click, persists in localStorage, and updates html lang", async () => {
    const user = userEvent.setup();
    render(
      <I18nextProvider i18n={i18n}>
        <LanguageToggle />
      </I18nextProvider>,
    );

    const ptBtn = screen.getByRole("button", { name: /Português/i });
    const enBtn = screen.getByRole("button", { name: /Inglês|English/i });

    expect(ptBtn).toHaveAttribute("aria-pressed", "true");
    expect(enBtn).toHaveAttribute("aria-pressed", "false");
    expect(document.documentElement.lang).toBe("pt-BR");

    await user.click(enBtn);

    expect(enBtn).toHaveAttribute("aria-pressed", "true");
    expect(ptBtn).toHaveAttribute("aria-pressed", "false");
    expect(window.localStorage.getItem(STORAGE_KEY)).toBe("en-US");
    expect(document.documentElement.lang).toBe("en-US");
  });

  it("supports keyboard-only navigation and activation", async () => {
    const user = userEvent.setup();
    render(
      <I18nextProvider i18n={i18n}>
        <LanguageToggle />
      </I18nextProvider>,
    );

    await user.tab();
    await user.tab();
    await user.keyboard("{Enter}");

    expect(window.localStorage.getItem(STORAGE_KEY)).toBe("en-US");
    expect(document.documentElement.lang).toBe("en-US");
  });
});
