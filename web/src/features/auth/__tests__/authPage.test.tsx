import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { changeAppLanguage, resources, SUPPORTED_LANGUAGES } from "../../../shared/i18n";
import { AuthPage } from "../AuthPage";
import { PRIVACY_CONTACT_EMAIL } from "../PrivacySections";

vi.mock("../AuthContext", () => ({
  useAuth: () => ({ login: vi.fn(), register: vi.fn(), verifyLogin: vi.fn() }),
}));

const password = () => document.querySelector<HTMLInputElement>("#auth-password")!;

describe("AuthPage", () => {
  beforeEach(async () => {
    await changeAppLanguage("pt-BR");
  });
  afterEach(cleanup);

  it("names the heading and does not repeat the brand or the tagline", () => {
    render(<AuthPage />);
    expect(screen.getByRole("heading", { level: 1, name: "Chiaro" })).toBeInTheDocument();
    expect(screen.getAllByRole("img", { name: "Chiaro" })).toHaveLength(1);
    expect(screen.getAllByText(resources["pt-BR"].translation.app.tagline)).toHaveLength(1);
  });

  it("shows and hides the password, and hides it again on the other tab", async () => {
    const user = userEvent.setup();
    render(<AuthPage />);
    expect(password()).toHaveAttribute("type", "password");

    await user.click(screen.getByRole("button", { name: "Mostrar senha" }));
    expect(password()).toHaveAttribute("type", "text");
    await user.click(screen.getByRole("button", { name: "Ocultar senha" }));
    expect(password()).toHaveAttribute("type", "password");

    await user.click(screen.getByRole("button", { name: "Mostrar senha" }));
    await user.click(screen.getByRole("tab", { name: "Criar conta" }));
    expect(password()).toHaveAttribute("type", "password");
  });

  it("has tabs that tell which one is selected and answer to the arrows", async () => {
    const user = userEvent.setup();
    render(<AuthPage />);
    const tabs = within(screen.getByRole("tablist"));
    const login = tabs.getByRole("tab", { name: "Entrar" });
    const register = tabs.getByRole("tab", { name: "Criar conta" });
    expect(login).toHaveAttribute("aria-selected", "true");
    expect(register).toHaveAttribute("aria-selected", "false");

    login.focus();
    await user.keyboard("{ArrowRight}");
    expect(register).toHaveAttribute("aria-selected", "true");
    expect(register).toHaveFocus();
    expect(screen.getByRole("tabpanel", { name: "Criar conta" })).toBeInTheDocument();
  });

  it("drops the tabs while recovering the password", async () => {
    const user = userEvent.setup();
    render(<AuthPage />);
    await user.click(screen.getByRole("button", { name: "Esqueci minha senha" }));
    expect(screen.queryByRole("tablist")).not.toBeInTheDocument();
    expect(screen.queryByRole("tabpanel")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /voltar/i }));
    expect(screen.getByRole("tablist")).toBeInTheDocument();
  });

  it("opens the notice from the sign-up text, with a mail link to the contact", async () => {
    const user = userEvent.setup();
    render(<AuthPage />);
    await user.click(screen.getByRole("tab", { name: "Criar conta" }));
    await user.click(screen.getByRole("button", { name: "aviso de privacidade" }));

    const dialog = screen.getByRole("dialog", { name: "Aviso de privacidade" });
    for (const link of within(dialog).getAllByRole("link", { name: PRIVACY_CONTACT_EMAIL })) {
      expect(link).toHaveAttribute("href", `mailto:${PRIVACY_CONTACT_EMAIL}`);
    }
  });

  it("finds the link phrase inside the sign-up text of every language", () => {
    for (const language of SUPPORTED_LANGUAGES) {
      const { signupNotice, signupNoticeLink } = resources[language].translation.privacy;
      expect(signupNotice.split(signupNoticeLink)).toHaveLength(2);
    }
  });
});
