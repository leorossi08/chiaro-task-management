import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import "../../../shared/i18n";
import * as tasksApi from "../../tasks/api";
import * as projectsApi from "../api";
import type { Project } from "../api";
import { PROJECT_STORAGE_KEY, useProjects } from "../useProjects";

vi.mock("../api");
vi.mock("../../tasks/api");

const makeProject = (overrides: Partial<Project> = {}): Project => ({
  id: "p1",
  name: "Casa",
  color_todo: null,
  color_doing: null,
  color_done: null,
  label_todo: null,
  label_doing: null,
  label_done: null,
  created_at: "2027-01-01T00:00:00.000Z",
  ...overrides,
});

describe("useProjects", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
  });

  it("loads projects, falls back to first when saved id is missing, and persists selection", async () => {
    const p1 = makeProject({ id: "p1", name: "Casa" });
    const p2 = makeProject({ id: "p2", name: "Trabalho" });
    window.localStorage.setItem(PROJECT_STORAGE_KEY, "deleted-id");
    vi.mocked(projectsApi.listProjects).mockResolvedValue([p1, p2]);

    const { result } = renderHook(() => useProjects());
    await waitFor(() => expect(result.current.projects).toHaveLength(2));
    expect(result.current.current?.id).toBe("p1");

    act(() => result.current.select("p2"));
    expect(result.current.current?.id).toBe("p2");
    expect(window.localStorage.getItem(PROJECT_STORAGE_KEY)).toBe("p2");
  });

  it("creates a project with template tasks and rolls back the project if a task fails", async () => {
    const existing = makeProject({ id: "p1", name: "Casa" });
    const created = makeProject({ id: "p2", name: "Viagem" });
    vi.mocked(projectsApi.listProjects).mockResolvedValue([existing]);
    vi.mocked(projectsApi.createProject).mockResolvedValue(created);
    vi.mocked(projectsApi.deleteProject).mockResolvedValue(undefined);
    vi.mocked(tasksApi.createTask)
      .mockResolvedValueOnce({} as never)
      .mockRejectedValueOnce(new Error("limit reached"));

    const { result } = renderHook(() => useProjects());
    await waitFor(() => expect(result.current.projects).toHaveLength(1));

    await expect(
      act(async () => {
        await result.current.create("Viagem", ["Passagem", "Hotel"]);
      }),
    ).rejects.toThrow("limit reached");

    expect(projectsApi.deleteProject).toHaveBeenCalledWith("p2");
    expect(result.current.projects.map((p) => p.id)).toEqual(["p1"]);
    expect(result.current.current?.id).toBe("p1");
  });

  it("updates column color optimistically and reverts when saving fails", async () => {
    const p1 = makeProject({ id: "p1", color_todo: "#a855f7" });
    vi.mocked(projectsApi.listProjects).mockResolvedValue([p1]);
    vi.mocked(projectsApi.updateProject).mockRejectedValueOnce(new Error("network"));

    const { result } = renderHook(() => useProjects());
    await waitFor(() => expect(result.current.current?.id).toBe("p1"));

    await expect(
      act(async () => {
        await result.current.setColor(p1, "todo", "#22c55e");
      }),
    ).rejects.toThrow("network");

    expect(result.current.current?.color_todo).toBe("#a855f7");
  });
});
