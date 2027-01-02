import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import "../../../shared/i18n";
import { plainText } from "../plainText";
import { TaskCard } from "../TaskCard";
import type { Task } from "../types";

const long = "https://7comm.inhire.app/vagas/0b1c2d3e-4f50-6172-8394/dev_front?utm=x_y";

const task: Task = {
  id: "t1",
  project_id: "p1",
  title: "Vaga",
  description: `Candidatar em ${long}.`,
  status: "todo",
  position: 0,
  due_at: null,
  is_overdue: false,
  tags: [],
  repeat: null,
  reminders: null,
  deleted_at: null,
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
};

describe("TaskCard", () => {
  afterEach(cleanup);

  it("previews only the site of a long address", () => {
    expect(plainText(task.description)).toBe("Candidatar em 7comm.inhire.app.");
    expect(plainText(`<${long}>`)).toBe("7comm.inhire.app");
    expect(plainText(`[${long}](${long})`)).toBe("7comm.inhire.app");
    expect(plainText("www.exemplo.com.br/uma/pagina/bem/comprida")).toBe("exemplo.com.br");
  });

  it("keeps short addresses and link names as they are", () => {
    expect(plainText("ver https://chiaro.app/ajuda")).toBe("ver https://chiaro.app/ajuda");
    expect(plainText(`[a vaga](${long})`)).toBe("a vaga");
  });

  it("keeps the actions in the same row with or without tags and date", () => {
    for (const extra of [{}, { tags: ["casa"], due_at: "2026-12-31T12:00:00Z" }]) {
      render(
        <TaskCard
          task={{ ...task, ...extra }}
          onEdit={() => {}}
          onDetails={() => {}}
          onDuplicate={() => {}}
          onDelete={() => {}}
        />,
      );
      const remove = screen.getByRole("button", { name: /excluir|delete|elimina/i });
      expect(remove.parentElement!.children).toHaveLength(4);
      expect(remove).toHaveClass("ml-auto");
      cleanup();
    }
  });
});
