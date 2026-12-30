import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { act } from "react";
import { I18nextProvider } from "react-i18next";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import i18n from "../../../shared/i18n";
import { NotesField } from "../NotesField";
import type { Stroke } from "../strokes";

const stroke: Stroke = { id: "a", ink: 1, width: 2, points: [[1, 2, 0.5]] };
/** What the account has. */
let notes: Map<string, Stroke[]>;
let offline: boolean;

function answer(url: string, { method = "GET", body }: RequestInit = {}) {
  if (offline) throw new TypeError("offline");
  const id = /\/notes\/(.+)$/.exec(url)?.[1];
  if (!id) return Response.json([...notes.keys()].map((id) => ({ id })));
  if (method === "PUT") notes.set(id, (JSON.parse(body as string) as { strokes: Stroke[] }).strokes);
  if (method === "DELETE") notes.delete(id);
  return method === "GET"
    ? Response.json({ id, strokes: notes.get(id) })
    : new Response(null, { status: 204 });
}

/** Speaks for the sheet, which does not run its script here. */
function write(message: object) {
  const source = document.querySelector("iframe")!.contentWindow;
  act(() => {
    window.dispatchEvent(new MessageEvent("message", { source, data: JSON.stringify(message) }));
  });
}

const press = (name: string | RegExp) => userEvent.click(screen.getByRole("button", { name }));

async function show() {
  render(
    <I18nextProvider i18n={i18n}>
      <NotesField taskId="t1" />
    </I18nextProvider>,
  );
  await screen.findByRole("button", { name: "Adicionar nota" });
}

beforeEach(async () => {
  await i18n.changeLanguage("pt-BR");
  notes = new Map([["n1", [stroke]]]);
  offline = false;
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => answer(url, init)));
  vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it("saves a new note on the way back, also with the phone's back button", async () => {
  await show();
  await press("Adicionar nota");
  write({ type: "add", stroke });
  act(() => window.history.back());
  await screen.findByRole("button", { name: "Abrir nota 2" });
  expect(notes.size).toBe(2);
});

it("leaves no trace of a note without writing", async () => {
  await show();
  await press("Adicionar nota");
  await press("Voltar para a tarefa");
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(notes.size).toBe(1);
  expect(screen.queryByRole("button", { name: "Abrir nota 2" })).toBeNull();
});

it("deletes a note whose strokes were all erased", async () => {
  await show();
  await press("Abrir nota 1");
  write({ type: "erase", ids: ["a"] });
  await press("Voltar para a tarefa");
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(notes.size).toBe(0);
  expect(screen.queryByRole("button", { name: "Abrir nota 1" })).toBeNull();
});

it("does not leave with unsaved strokes without asking, and tries again", async () => {
  const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
  await show();
  await press("Abrir nota 1");
  offline = true;
  write({ type: "add", stroke: { ...stroke, id: "b" } });
  await press("Voltar para a tarefa");
  expect(await screen.findByRole("alert")).toHaveTextContent("Não foi salvo.");
  expect(confirm).toHaveBeenCalledOnce();
  offline = false;
  await press("Tentar novamente");
  await waitFor(() => expect(notes.get("n1")).toHaveLength(2));
  await press("Voltar para a tarefa");
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(confirm).toHaveBeenCalledOnce();
});
