import {
  AlertCircle,
  ArrowUpDown,
  Keyboard,
  Search,
  SlidersHorizontal,
  Tag,
  Trash2,
  X,
} from "lucide-react";
import { useState, type RefObject } from "react";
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
  const [mobileOpen, setMobileOpen] = useState(false);

  const activeSecondaryCount =
    (filters.tag ? 1 : 0) +
    (filters.overdue ? 1 : 0) +
    (filters.sort !== "position" ? 1 : 0);

  const hasActiveFilters = Boolean(filters.search.trim() || activeSecondaryCount > 0);
  const showMobileDrawer = mobileOpen || activeSecondaryCount > 0;

  return (
    <div className="flex flex-col gap-2.5">
      {/* Row 1: Search + Mobile filter toggle + Trash + Desktop inline controls */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <div className="relative min-w-0 flex-1 lg:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 sm:h-3.5 sm:w-3.5 -translate-y-1/2 text-[#71717a]" />
            <input
              ref={searchInputRef}
              type="search"
              value={filters.search}
              onChange={(e) => onChange({ search: e.target.value })}
              placeholder="Buscar tarefas..."
              aria-label="Buscar tarefas"
              className="h-10 sm:h-8 w-full rounded-[8px] border border-[#262626] bg-[#0a0a0a] pl-9 sm:pl-8 pr-3 text-base sm:text-xs text-[#fafafa] placeholder:text-[#71717a] focus:border-[#fafafa] focus:outline-none"
            />
          </div>

          {/* Mobile-only filter drawer toggle (< 640px) */}
          <Button
            variant={showMobileDrawer ? "primary" : "secondary"}
            size="sm"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={showMobileDrawer}
            aria-label="Filtros"
            className="shrink-0 sm:hidden"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>Filtros</span>
            {activeSecondaryCount > 0 ? (
              <span className="font-mono text-[11px]">({activeSecondaryCount})</span>
            ) : null}
          </Button>

          {/* Desktop (>= 1024px) inline secondary filters */}
          <div className="hidden lg:flex lg:items-center lg:gap-2">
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
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {hasActiveFilters ? (
            <Button variant="ghost" size="sm" onClick={onClear} className="lg:hidden">
              <X className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Limpar</span>
            </Button>
          ) : null}

          <Button
            variant={filters.view === "trash" ? "primary" : "secondary"}
            size="sm"
            onClick={() =>
              onChange({ view: filters.view === "trash" ? "board" : "trash", overdue: false })
            }
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span className="hidden xs:inline sm:inline">
              {filters.view === "trash" ? "Voltar ao quadro" : "Lixeira"}
            </span>
            <span className="sm:hidden">
              {filters.view === "trash" ? "Quadro" : "Lixeira"}
            </span>
          </Button>

          <Button
            variant="secondary"
            size="sm"
            onClick={onOpenShortcuts}
            aria-label="Atalhos de teclado"
            title="Atalhos de teclado (?)"
            className="fine-pointer-only hidden sm:inline-flex"
          >
            <Keyboard className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      {/* Row 2 on Mobile (when toggled) and Tablet/iPad (640px - 1023px always visible) */}
      <div
        className={`${
          showMobileDrawer ? "grid" : "hidden"
        } grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center lg:hidden`}
      >
        <div className="relative flex items-center">
          <Tag className="pointer-events-none absolute left-3 sm:left-2.5 h-3.5 w-3.5 text-[#71717a]" />
          <select
            aria-label="Filtrar por tag (móvel)"
            value={filters.tag}
            onChange={(e) => onChange({ tag: e.target.value })}
            className="h-10 sm:h-8 w-full sm:w-auto rounded-[8px] border border-[#262626] bg-[#0a0a0a] pl-8 pr-6 font-mono text-base sm:text-xs text-[#fafafa] focus:border-[#fafafa] focus:outline-none"
          >
            <option value="">Todas as tags</option>
            {tags.map((tag) => (
              <option key={tag} value={tag}>
                {tag}
              </option>
            ))}
          </select>
        </div>

        <div className="relative flex items-center">
          <ArrowUpDown className="pointer-events-none absolute left-3 sm:left-2.5 h-3.5 w-3.5 text-[#71717a]" />
          <select
            aria-label="Ordenar tarefas (móvel)"
            value={filters.sort}
            onChange={(e) => onChange({ sort: e.target.value as TaskSort })}
            className="h-10 sm:h-8 w-full sm:w-auto rounded-[8px] border border-[#262626] bg-[#0a0a0a] pl-8 pr-6 text-base sm:text-xs text-[#fafafa] focus:border-[#fafafa] focus:outline-none"
          >
            {SORT_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        {filters.view === "board" ? (
          <Button
            variant="secondary"
            size="sm"
            onClick={() => onChange({ overdue: !filters.overdue })}
            className={`col-span-2 sm:col-span-1 ${
              filters.overdue
                ? "border-[#7f1d1d] bg-[#140707] text-[#f87171] hover:border-[#ef4444]"
                : ""
            }`}
          >
            <AlertCircle className="h-3.5 w-3.5" />
            Somente atrasadas
          </Button>
        ) : null}
      </div>
    </div>
  );
}
