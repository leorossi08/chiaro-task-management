import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { getActiveLanguage } from "../../../shared/i18n";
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
      usualReminder="tenMinutes"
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

  it("offers the reminders that fit the due date, starting from the usual one", async () => {
    const user = userEvent.setup();
    const onSubmit = renderModal();
    const values = () =>
      [...document.querySelector<HTMLSelectElement>("#task-reminder")!.options].map((o) => o.value);
    expect(document.querySelector("#task-reminder")).toBeNull();

    await user.type(document.querySelector("#task-title")!, "Dentista");
    await user.type(document.querySelector("#task-due-date")!, "2026-12-31");
    expect(values()).toEqual(["", "off", "onTime", "oneDay"]);
    await user.type(document.querySelector("#task-due-time")!, "15:00");
    expect(values()).toEqual(["", "off", "onTime", "tenMinutes", "oneHour", "oneDay"]);
    expect(document.querySelector<HTMLSelectElement>("#task-reminder")!.value).toBe("");
    await user.selectOptions(document.querySelector("#task-reminder")!, "oneHour");
    await user.click(screen.getByRole("button", { name: /criar|create|crea/i }));
    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ reminder: "oneHour" }));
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
});
