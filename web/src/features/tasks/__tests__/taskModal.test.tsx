import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import i18n, { getActiveLanguage } from "../../../shared/i18n";
import { TaskModal } from "../TaskModal";
import type { Task } from "../types";

const projects = [
  { id: "p1", name: "Casa" },
  { id: "p2", name: "Trabalho" },
].map((p) => ({
  ...p,
  color_todo: null,
  color_doing: null,
  color_done: null,
  created_at: "2026-01-01T00:00:00Z",
}));

function renderModal(task: Task | null = null) {
  const onSubmit = vi.fn().mockResolvedValue(undefined);
  render(
    <TaskModal
      open
      initialStatus="todo"
      task={task}
      projects={projects}
      currentProjectId="p1"
      usualReminders={[10]}
      onClose={() => {}}
      onSubmit={onSubmit}
    />,
  );
  return onSubmit;
}

describe("TaskModal", () => {
  afterEach(cleanup);

  it("saves a date without a time as the end of that day, in the chosen project", async () => {
    const user = userEvent.setup();
    const onSubmit = renderModal();

    expect(document.querySelector<HTMLSelectElement>("#task-project")?.value).toBe("p1");
    await user.type(document.querySelector("#task-title")!, "Pagar conta");
    await user.selectOptions(document.querySelector("#task-project")!, "p2");
    await user.type(document.querySelector("#task-due-date")!, "2026-12-31");
    await user.click(screen.getByRole("button", { name: /criar|create|crea/i }));

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        project_id: "p2",
        due_at: new Date("2026-12-31T23:59").toISOString(),
      }),
    );
  });

  it("adds reminders with one tap, and asks for the hour when they need it", async () => {
    await i18n.changeLanguage("pt-BR");
    const user = userEvent.setup();
    const onSubmit = renderModal();
    const button = (name: string) => screen.getByRole<HTMLButtonElement>("button", { name });
    const chosen = () =>
      within(screen.getByRole("list", { name: "Lembretes" }))
        .getAllByRole("listitem")
        .map((item) => item.textContent);
    expect(screen.queryByText("Lembretes")).toBeNull();

    // The date comes from the title, and stays when the hour is chosen below.
    await user.type(document.querySelector("#task-title")!, "Dentista 31/12/2099");
    expect(chosen()).toEqual([expect.stringMatching(/^No dia.*31.*09:00$/)]);
    expect(screen.getByText("Padrão da conta")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: /Adicionar lembrete/ }));
    await user.click(button("30 min antes"));
    expect(screen.getByText("Para avisar 30 min antes, escolha a hora do prazo.")).toBeTruthy();
    const hourPicker = screen.getByRole("group", { name: "Hora do prazo" });
    for (let i = 0; i < 6; i += 1) {
      await user.click(within(hourPicker).getByRole("button", { name: "Aumentar hora" }));
    }
    await user.click(button("Usar esta hora"));
    expect(chosen()).toEqual([
      expect.stringMatching(/^Na hora.*15:00$/),
      expect.stringMatching(/^30 min antes.*14:30$/),
    ]);

    await user.click(button("Outro tempo"));
    await user.type(screen.getByLabelText("Quantidade"), "0{Enter}");
    expect(screen.getByText(/de 1 minuto a 30 dias/)).toBeTruthy();
    await user.clear(screen.getByLabelText("Quantidade"));
    await user.selectOptions(screen.getByLabelText("Unidade"), "hours");
    await user.type(screen.getByLabelText("Quantidade"), "4{Enter}");
    expect(onSubmit).not.toHaveBeenCalled();
    await user.click(button("Tirar Na hora"));
    await user.click(screen.getByRole("tab", { name: "horas" }));
    await user.click(button("1 hora antes"));
    await user.click(screen.getByRole("tab", { name: "dias" }));
    for (const name of ["2 dias antes", "7 dias antes"]) await user.click(button(name));
    expect(button("Outro tempo").disabled).toBe(true);
    await user.click(screen.getByRole("tab", { name: "minutos" }));
    expect(button("5 min antes").disabled).toBe(true);

    await user.click(button("Criar tarefa"));
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "Dentista",
        due_at: new Date("2099-12-31T15:00").toISOString(),
        reminders: [30, 60, 240, 2880, 10080],
      }),
    );
  });

  it("says when a reminder is already past", async () => {
    await i18n.changeLanguage("pt-BR");
    renderModal();
    fireEvent.change(document.querySelector("#task-due-date")!, { target: { value: "2020-01-02" } });
    expect(screen.getByText("já passou")).toBeTruthy();
  });

  it("repeats on the chosen weekdays, starting from the one of the due date", async () => {
    const user = userEvent.setup();
    const onSubmit = renderModal();
    expect(document.querySelector("#task-repeat")).toBeNull();

    await user.type(document.querySelector("#task-title")!, "Academia");
    await user.type(document.querySelector("#task-due-date")!, "2026-12-30");
    await user.selectOptions(document.querySelector("#task-repeat")!, "weekly");
    await user.click(screen.getByRole("button", { name: /^(segunda|monday|lunedì)/i }));
    await user.click(screen.getByRole("button", { name: /criar|create|crea/i }));

    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ repeat: "weekly:1,3" }));
  });

  it("sends no due date when none is picked", async () => {
    const user = userEvent.setup();
    const onSubmit = renderModal();

    await user.type(document.querySelector("#task-title")!, "Sem prazo");
    await user.click(screen.getByRole("button", { name: /criar|create|crea/i }));

    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ due_at: null }));
  });

  it("reads the due date from the title, unless the person says no", async () => {
    const user = userEvent.setup();
    const onSubmit = renderModal();
    const typed = { "pt-BR": "Pagar luz amanhã 10h", "en-US": "Pagar luz tomorrow at 10am", "it-IT": "Pagar luz domani alle 10" };
    const title = typed[getActiveLanguage()];
    await user.type(document.querySelector("#task-title")!, title);
    await user.click(screen.getByRole("button", { name: /criar|create|crea/i }));

    const due = new Date();
    due.setDate(due.getDate() + 1);
    due.setHours(10, 0, 0, 0);
    expect(onSubmit).toHaveBeenLastCalledWith(
      expect.objectContaining({ title: "Pagar luz", due_at: due.toISOString() }),
    );

    await user.click(screen.getByRole("button", { name: /manter|keep|mantieni/i }));
    await user.click(screen.getByRole("button", { name: /criar|create|crea/i }));
    expect(onSubmit).toHaveBeenLastCalledWith(expect.objectContaining({ title, due_at: null }));
  });

  it("keeps the monthly rule of a task moved on the calendar, until its date changes", async () => {
    const user = userEvent.setup();
    const onSubmit = renderModal({
      id: "t1",
      title: "Aluguel",
      description: "",
      status: "todo",
      due_at: new Date("2027-01-08T10:00").toISOString(),
      tags: [],
      repeat: "monthly:5",
    } as unknown as Task);
    const save = () => user.click(screen.getByRole("button", { name: /salvar|save|salva/i }));

    await user.type(document.querySelector("#task-title")!, " de casa");
    await save();
    expect(onSubmit).toHaveBeenLastCalledWith(expect.objectContaining({ repeat: "monthly:5" }));

    await user.clear(document.querySelector("#task-due-date")!);
    await user.type(document.querySelector("#task-due-date")!, "2027-01-10");
    await save();
    expect(onSubmit).toHaveBeenLastCalledWith(expect.objectContaining({ repeat: "monthly:10" }));
  });

  it("offers Google Calendar only once there is a title and a date", async () => {
    const user = userEvent.setup();
    renderModal();
    const link = () => screen.queryByRole("link", { name: /google/i });

    await user.type(document.querySelector("#task-title")!, "Pagar conta");
    expect(link()).toBeNull();
    await user.type(document.querySelector("#task-due-date")!, "2026-12-31");

    expect(link()?.getAttribute("href")).toContain("dates=20261231%2F20270101");
    expect(link()?.getAttribute("rel")).toBe("noopener noreferrer");
  });

  it("does not call the keyboard when editing on a touch screen", () => {
    const existing = {
      id: "t1",
      title: "Antiga",
      description: "",
      status: "todo",
      due_at: null,
      tags: [],
      repeat: null,
      reminders: null,
    } as unknown as Task;
    const original = window.matchMedia;
    window.matchMedia = ((query: string) => ({
      matches: query === "(pointer: coarse)",
    })) as typeof window.matchMedia;
    try {
      renderModal(existing);
      expect(document.querySelector("#task-title")).not.toHaveFocus();
      cleanup();
      renderModal();
      expect(document.querySelector("#task-title")).toHaveFocus();
    } finally {
      window.matchMedia = original;
    }
  });
});
