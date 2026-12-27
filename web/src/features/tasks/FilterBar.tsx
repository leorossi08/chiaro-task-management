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
import { useTranslation } from "react-i18next";
import { formatNumber } from "../../shared/i18n/format";
import { getActiveLanguage } from "../../shared/i18n/index";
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
  const { t, i18n } = useTranslation();
  const [mobileOpen, setMobileOpen] = useState(false);

  const locale =
    i18n.language === "pt-BR" || i18n.language === "en-US"
      ? i18n.language
      : getActiveLanguage();

  const activeSecondaryCount =
    (filters.tag ? 1 : 0) +
    (filters.overdue ? 1 : 0) +
    (filters.sort !== "position" ? 1 : 0);

  const hasActiveFilters = Boolean(filters.search.trim() || activeSecondaryCount > 0);
  const showMobileDrawer = mobileOpen || activeSecondaryCount > 0;

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <div className="relative min-w-0 flex-1 lg:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 sm:h-3.5 sm:w-3.5 -translate-y-1/2 text-[#71717a]" />
            <input
              ref={searchInputRef}
              type="search"
              value={filters.search}
              onChange={(e) => onChange({ search: e.target.value })}
              placeholder={t("tasks.filters.searchPlaceholder")}
              aria-label={t("tasks.filters.searchLabel")}
              className="h-10 sm:h-8 w-full rounded-[8px] border border-[#262626] bg-[#0a0a0a] pl-9 sm:pl-8 pr-3 text-base sm:text-xs text-[#fafafa] placeholder:text-[#71717a] focus:border-[#fafafa] focus:outline-none"
            />
          </div>

          <Button
            variant={showMobileDrawer ? "primary" : "secondary"}
            size="sm"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={showMobileDrawer}
            aria-label={
              activeSecondaryCount > 0
                ? t("tasks.filters.activeCount", {
                    count: activeSecondaryCount,
                    formattedCount: formatNumber(activeSecondaryCount, locale),
                  })
                : t("tasks.filters.toggleButton")
            }
            className="shrink-0 sm:hidden"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>{t("tasks.filters.toggleButton")}</span>
            {activeSecondaryCount > 0 ? (
              <span className="font-mono text-[11px]">
                ({formatNumber(activeSecondaryCount, locale)})
              </span>
            ) : null}
          </Button>

          <div className="hidden lg:flex lg:items-center lg:gap-2">
            <div className="relative inline-flex items-center">
              <Tag className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-[#71717a]" />
              <select
                aria-label={t("tasks.filters.tagLabel")}
                value={filters.tag}
                onChange={(e) => onChange({ tag: e.target.value })}
                className="h-8 rounded-[8px] border border-[#262626] bg-[#0a0a0a] pl-8 pr-6 font-mono text-xs text-[#fafafa] focus:border-[#fafafa] focus:outline-none"
              >
                <option value="">{t("tasks.filters.allTags")}</option>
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
                {t("tasks.filters.overdue")}
              </Button>
            ) : null}

            <div className="relative inline-flex items-center">
              <ArrowUpDown className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-[#71717a]" />
              <select
                aria-label={t("tasks.sort.ariaLabel")}
                value={filters.sort}
                onChange={(e) => onChange({ sort: e.target.value as TaskSort })}
                className="h-8 rounded-[8px] border border-[#262626] bg-[#0a0a0a] pl-8 pr-6 text-xs text-[#fafafa] focus:border-[#fafafa] focus:outline-none"
              >
                {SORT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {t(opt.labelKey)}
                  </option>
                ))}
              </select>
            </div>

            {hasActiveFilters ? (
              <Button variant="ghost" size="sm" onClick={onClear}>
                <X className="h-3.5 w-3.5" />
                {t("common.clear")}
              </Button>
            ) : null}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {hasActiveFilters ? (
            <Button variant="ghost" size="sm" onClick={onClear} className="lg:hidden">
              <X className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{t("common.clear")}</span>
            </Button>
          ) : null}

          <Button
            variant={filters.view === "trash" ? "primary" : "secondary"}
            size="sm"
            onClick={() =>
              onChange({ view: filters.view === "trash" ? "board" : "trash", overdue: false })
            }
            className="lg:hidden"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">
              {filters.view === "trash" ? t("tasks.filters.backToBoard") : t("navigation.trash")}
            </span>
            <span className="sm:hidden">
              {filters.view === "trash"
                ? t("tasks.filters.backToBoardShort")
                : t("navigation.trash")}
            </span>
          </Button>

          <Button
            variant="secondary"
            size="sm"
            onClick={onOpenShortcuts}
            aria-label={t("tasks.filters.shortcutsLabel")}
            title={t("tasks.filters.shortcutsTitle")}
            className="fine-pointer-only hidden sm:inline-flex"
          >
            <Keyboard className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      <div
        className={`${
          showMobileDrawer ? "grid" : "hidden"
        } grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center lg:hidden`}
      >
        <div className="relative flex items-center">
          <Tag className="pointer-events-none absolute left-3 sm:left-2.5 h-3.5 w-3.5 text-[#71717a]" />
          <select
            aria-label={t("tasks.filters.tagLabel")}
            value={filters.tag}
            onChange={(e) => onChange({ tag: e.target.value })}
            className="h-10 sm:h-8 w-full sm:w-auto rounded-[8px] border border-[#262626] bg-[#0a0a0a] pl-8 pr-6 font-mono text-base sm:text-xs text-[#fafafa] focus:border-[#fafafa] focus:outline-none"
          >
            <option value="">{t("tasks.filters.allTags")}</option>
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
            aria-label={t("tasks.sort.ariaLabel")}
            value={filters.sort}
            onChange={(e) => onChange({ sort: e.target.value as TaskSort })}
            className="h-10 sm:h-8 w-full sm:w-auto rounded-[8px] border border-[#262626] bg-[#0a0a0a] pl-8 pr-6 text-base sm:text-xs text-[#fafafa] focus:border-[#fafafa] focus:outline-none"
          >
            {SORT_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {t(opt.labelKey)}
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
            {t("tasks.filters.overdueOnly")}
          </Button>
        ) : null}
      </div>
    </div>
  );
}
