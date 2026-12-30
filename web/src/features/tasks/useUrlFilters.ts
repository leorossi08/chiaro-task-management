import { useCallback, useEffect, useState } from "react";
import type { TaskFilters, TaskSort, ViewMode } from "./types";

const VALID_SORTS = new Set<TaskSort>([
  "position",
  "due_asc",
  "due_desc",
  "created_desc",
  "title_asc",
]);

const VIEWS: ViewMode[] = ["board", "today", "week", "calendar", "stats", "trash", "pomodoro", "profile"];

function readFiltersFromUrl(): TaskFilters {
  const params = new URLSearchParams(window.location.search);
  const rawSort = params.get("sort") as TaskSort | null;

  return {
    search: params.get("q") ?? "",
    tag: params.get("tag") ?? "",
    overdue: params.get("overdue") === "1",
    sort: rawSort && VALID_SORTS.has(rawSort) ? rawSort : "position",
    view: VIEWS.find((view) => view === params.get("view")) ?? "board",
  };
}

function writeFiltersToUrl(filters: TaskFilters): void {
  const params = new URLSearchParams();
  if (filters.search.trim()) params.set("q", filters.search.trim());
  if (filters.tag.trim()) params.set("tag", filters.tag.trim());
  if (filters.overdue) params.set("overdue", "1");
  if (filters.sort !== "position") params.set("sort", filters.sort);
  if (filters.view !== "board") params.set("view", filters.view);

  const query = params.toString();
  const nextUrl = `${window.location.pathname}${query ? `?${query}` : ""}`;
  window.history.replaceState(null, "", nextUrl);
}

export function useUrlFilters() {
  const [filters, setFiltersState] = useState<TaskFilters>(readFiltersFromUrl);

  useEffect(() => {
    const onPopState = () => setFiltersState(readFiltersFromUrl());
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const updateFilters = useCallback((patch: Partial<TaskFilters>) => {
    setFiltersState((prev) => {
      const next = { ...prev, ...patch };
      writeFiltersToUrl(next);
      return next;
    });
  }, []);

  const clearFilters = useCallback(() => {
    const next: TaskFilters = {
      search: "",
      tag: "",
      overdue: false,
      sort: "position",
      view: filters.view,
    };
    writeFiltersToUrl(next);
    setFiltersState(next);
  }, [filters.view]);

  return { filters, updateFilters, clearFilters };
}
