import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { I18nextProvider } from "react-i18next";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import i18n, { STORAGE_KEY, changeAppLanguage, readSavedLanguage } from "../index";
import { LanguageToggle } from "../LanguageToggle";

describe("LanguageToggle", () => {
  afterEach(cleanup);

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

  it("switches to Italian and restores it as the saved language", async () => {
    const user = userEvent.setup();
    render(
      <I18nextProvider i18n={i18n}>
        <LanguageToggle fullLabels />
      </I18nextProvider>,
    );

    await user.click(screen.getByRole("button", { name: "Italiano (Italia)" }));

    expect(screen.getByRole("group", { name: "Seleziona la lingua" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Italiano (Italia)" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(readSavedLanguage()).toBe("it-IT");
    expect(document.documentElement.lang).toBe("it-IT");
  });

  it.each(["pt-BR", "en-US", "it-IT"] as const)(
    "writes each language in its own words when the site is in %s",
    async (language) => {
      await changeAppLanguage(language);
      render(
        <I18nextProvider i18n={i18n}>
          <LanguageToggle fullLabels />
        </I18nextProvider>,
      );
      for (const name of ["Português (Brasil)", "English (US)", "Italiano (Italia)"]) {
        expect(screen.getByRole("button", { name })).toHaveTextContent(name);
      }
    },
  );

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
