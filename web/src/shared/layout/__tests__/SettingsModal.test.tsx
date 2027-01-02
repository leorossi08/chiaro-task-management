import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { changeAppLanguage } from "../../i18n";
import { SettingsModal } from "../SettingsModal";

const auth = vi.hoisted(() => ({ user: null as { name: string } | null }));

vi.mock("../../../features/auth/AuthContext", () => ({ useAuth: () => auth }));
vi.mock("../../../features/auth/ReminderPicker", () => ({ ReminderPicker: () => null }));

describe("SettingsModal", () => {
  beforeAll(async () => {
    await changeAppLanguage("pt-BR");
  });
  afterEach(cleanup);

  it("only titles the reminders for who is signed in", () => {
    auth.user = null;
    render(<SettingsModal open onClose={() => {}} />);
    expect(screen.queryByRole("heading", { name: "Lembretes" })).not.toBeInTheDocument();
    cleanup();

    auth.user = { name: "Pessoa" };
    render(<SettingsModal open onClose={() => {}} />);
    expect(screen.getByRole("heading", { name: "Lembretes" })).toBeInTheDocument();
  });
});
