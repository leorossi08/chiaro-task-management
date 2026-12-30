import { Search, SlidersHorizontal, X } from "lucide-react";
import { useState, type RefObject } from "react";
import { useTranslation } from "react-i18next";
import { formatNumber } from "../../shared/i18n/format";
import { getActiveLanguage } from "../../shared/i18n/index";
import { Button } from "../../shared/ui/Button";
import { Modal } from "../../shared/ui/Modal";
import { SORT_OPTIONS, type TaskFilters, type TaskSort } from "./types";

interface MobileSearchBarProps {
  filters: TaskFilters;
  tags: string[];
  inputRef?: RefObject<HTMLInputElement | null>;
  onChange: (patch: Partial<TaskFilters>) => void;
  onClose: () => void;
}

/** Inline search input + bottom sheet filters, matching the Chiaro mobile app. */
export function MobileSearchBar({
  filters,
  tags,
  inputRef,
  onChange,
  onClose,
}: MobileSearchBarProps) {
  const { t, i18n } = useTranslation();
  const [sheetOpen, setSheetOpen] = useState(false);
  const locale =
    i18n.language === "pt-BR" || i18n.language === "en-US"
      ? i18n.language
      : getActiveLanguage();

  const activeCount =
    (filters.tag ? 1 : 0) +
    (filters.overdue ? 1 : 0) +
    (filters.sort !== "position" ? 1 : 0);

  return (
    <div className="sm:hidden">
      <div className="flex items-center rounded-[8px] border border-line bg-surface pl-3.5 pr-1">
        <Search className="h-[18px] w-[18px] shrink-0 text-subtle" />
        <input
          ref={inputRef}
          autoFocus
          type="search"
          value={filters.search}
          onChange={(e) => onChange({ search: e.target.value })}
          placeholder={t("tasks.filters.searchPlaceholder")}
          aria-label={t("tasks.filters.searchLabel")}
          className="h-12 min-w-0 flex-1 bg-transparent px-2.5 text-base text-fg placeholder:text-subtle focus:outline-none"
        />
        {activeCount > 0 ? (
          <span className="font-mono text-xs text-fg">
            {formatNumber(activeCount, locale)}
          </span>
        ) : null}
        <button
          type="button"
          onClick={() => setSheetOpen(true)}
          aria-label={
            activeCount > 0
              ? t("tasks.filters.activeCount", {
                  count: activeCount,
                  formattedCount: formatNumber(activeCount, locale),
                })
              : t("tasks.filters.toggleButton")
          }
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[8px] text-muted hover:text-fg cursor-pointer touch-manipulation"
        >
          <SlidersHorizontal className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={onClose}
          aria-label={t("common.close")}
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[8px] text-muted hover:text-fg cursor-pointer touch-manipulation"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <Modal open={sheetOpen} title={t("tasks.filters.toggleButton")} onClose={() => setSheetOpen(false)}>
        <div className="flex flex-col gap-5">
          {tags.length > 0 ? (
            <div className="flex flex-col gap-2">
              <span className="font-mono text-xs uppercase tracking-wider text-muted">
                {t("tasks.filters.tagLabel")}
              </span>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  aria-pressed={filters.tag === ""}
                  onClick={() => onChange({ tag: "" })}
                  className={`h-9 rounded-[8px] border px-3 text-sm transition-colors cursor-pointer touch-manipulation ${
                    filters.tag === ""
                      ? "border-fg bg-fg font-medium text-bg"
                      : "border-line bg-bg text-muted hover:text-fg"
                  }`}
                >
                  {t("tasks.filters.allTags")}
                </button>
                {tags.map((tag) => {
                  const selected = filters.tag === tag;
                  return (
                    <button
                      key={tag}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => onChange({ tag: selected ? "" : tag })}
                      className={`h-9 rounded-[8px] border px-3 font-mono text-xs transition-colors cursor-pointer touch-manipulation ${
                        selected
                          ? "border-fg bg-fg font-medium text-bg"
                          : "border-line bg-bg text-muted hover:text-fg"
                      }`}
                    >
                      #{tag}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          <Button
            role="switch"
            aria-checked={filters.overdue}
            variant={filters.overdue ? "danger" : "secondary"}
            onClick={() => onChange({ overdue: !filters.overdue })}
            className="w-full"
          >
            {t("tasks.filters.overdueOnly")}
          </Button>

          <div className="flex flex-col gap-2">
            <span className="font-mono text-xs uppercase tracking-wider text-muted">
              {t("tasks.sort.ariaLabel")}
            </span>
            <div className="flex flex-wrap gap-1.5">
              {SORT_OPTIONS.map(({ value, labelKey }) => {
                const selected = filters.sort === value;
                return (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => onChange({ sort: value as TaskSort })}
                    className={`h-9 rounded-[8px] border px-3 text-sm transition-colors cursor-pointer touch-manipulation ${
                      selected
                        ? "border-fg bg-fg font-medium text-bg"
                        : "border-line bg-bg text-muted hover:text-fg"
                    }`}
                  >
                    {t(labelKey)}
                  </button>
                );
              })}
            </div>
          </div>

          <Button
            variant="secondary"
            disabled={activeCount === 0}
            onClick={() => onChange({ tag: "", overdue: false, sort: "position" })}
            className="w-full"
          >
            {t("common.clear")}
          </Button>
        </div>
      </Modal>
    </div>
  );
}
