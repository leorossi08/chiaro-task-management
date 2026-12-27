import {
  AlertCircle,
  ArrowUpDown,
  Keyboard,
  Search,
  Tag,
  Trash2,
  X,
} from "lucide-react";
import type { RefObject } from "react";
import { Button } from "../../shared/ui/Button";
import { SORT_OPTIONS, type TaskFilters, type TaskSort } from "./types";

interface FilterBarProps {
  filters: TaskFilters;
  tags: string[];
  searchInputRef: RefObject<HTMLInputElement | null>;
  onChange: (patch: Partial<TaskFilters>) => void;
  onClear: () => void;
  onOpenShortcuts: () => void;
}

export function FilterBar({
  filters,
  tags,
  searchInputRef,
  onChange,
  onClear,
  onOpenShortcuts,
}: FilterBarProps) {
  const hasActiveFilters = Boolean(
    filters.search.trim() || filters.tag || filters.overdue || filters.sort !== "position",
  );

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-1 flex-wrap items-center gap-2">
        <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#71717a]" />
          <input
            ref={searchInputRef}
            type="search"
            value={filters.search}
            onChange={(e) => onChange({ search: e.target.value })}
            placeholder="Buscar tarefas... (/)"
            aria-label="Buscar tarefas"
            className="h-8 w-full rounded-[8px] border border-[#262626] bg-[#0a0a0a] pl-8 pr-3 text-xs text-[#fafafa] placeholder:text-[#71717a] focus:border-[#fafafa] focus:outline-none"
          />
        </div>

        <div className="relative inline-flex items-center">
          <Tag className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-[#71717a]" />
          <select
            aria-label="Filtrar por tag"
            value={filters.tag}
            onChange={(e) => onChange({ tag: e.target.value })}
            className="h-8 rounded-[8px] border border-[#262626] bg-[#0a0a0a] pl-8 pr-6 font-mono text-xs text-[#fafafa] focus:border-[#fafafa] focus:outline-none"
          >
            <option value="">Todas as tags</option>
            {tags.map((tag) => (
              <option key={tag} value={tag}>
                {tag}
              </option>
            ))}
          </select>
        </div>

        {filters.view === "board" ? (
          <Button
            variant="secondary"
            size="sm"
            onClick={() => onChange({ overdue: !filters.overdue })}
            className={
              filters.overdue
                ? "border-[#7f1d1d] bg-[#140707] text-[#f87171] hover:border-[#ef4444]"
                : ""
            }
          >
            <AlertCircle className="h-3.5 w-3.5" />
            Atrasadas
          </Button>
        ) : null}

        <div className="relative inline-flex items-center">
          <ArrowUpDown className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-[#71717a]" />
          <select
            aria-label="Ordenar tarefas"
            value={filters.sort}
            onChange={(e) => onChange({ sort: e.target.value as TaskSort })}
            className="h-8 rounded-[8px] border border-[#262626] bg-[#0a0a0a] pl-8 pr-6 text-xs text-[#fafafa] focus:border-[#fafafa] focus:outline-none"
          >
            {SORT_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        {hasActiveFilters ? (
          <Button variant="ghost" size="sm" onClick={onClear}>
            <X className="h-3.5 w-3.5" />
            Limpar
          </Button>
        ) : null}
      </div>

      <div className="flex items-center gap-2">
        <Button
          variant={filters.view === "trash" ? "primary" : "secondary"}
          size="sm"
          onClick={() =>
            onChange({ view: filters.view === "trash" ? "board" : "trash", overdue: false })
          }
        >
          <Trash2 className="h-3.5 w-3.5" />
          {filters.view === "trash" ? "Voltar ao quadro" : "Lixeira"}
        </Button>

        <Button
          variant="secondary"
          size="sm"
          onClick={onOpenShortcuts}
          aria-label="Atalhos de teclado"
          title="Atalhos de teclado (?)"
        >
          <Keyboard className="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>
  );
}
