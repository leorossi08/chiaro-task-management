import { ChevronDown, Search, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { LogoBars } from "../ui/Logo";

interface MobileBoardHeaderProps {
  projectName: string;
  searching: boolean;
  hasFilters: boolean;
  trashedCount: number;
  onOpenProjects: () => void;
  onToggleSearch: () => void;
  onOpenTrash: () => void;
}

/** Compact top bar for the mobile board screen, matching the Chiaro mobile app. */
export function MobileBoardHeader({
  projectName,
  searching,
  hasFilters,
  trashedCount,
  onOpenProjects,
  onToggleSearch,
  onOpenTrash,
}: MobileBoardHeaderProps) {
  const { t } = useTranslation();

  return (
    <header className="sticky top-0 z-30 shrink-0 border-b border-line bg-bg/95 pt-safe backdrop-blur-sm sm:hidden">
      <div className="flex min-h-16 items-center gap-3 pl-4 pr-2">
        <LogoBars />
        <button
          type="button"
          onClick={onOpenProjects}
          aria-label={t("projects.choose", { name: projectName })}
          className="flex min-w-0 flex-1 items-center gap-1 py-2 text-left cursor-pointer touch-manipulation"
        >
          <span className="truncate text-lg font-semibold text-fg">{projectName}</span>
          <ChevronDown className="h-[18px] w-[18px] shrink-0 text-muted" />
        </button>

        <div className="flex shrink-0 items-center">
          <button
            type="button"
            onClick={onToggleSearch}
            aria-label={t("tasks.filters.searchLabel")}
            aria-expanded={searching}
            className={`relative inline-flex h-11 w-11 items-center justify-center rounded-[8px] transition-colors cursor-pointer touch-manipulation ${
              searching || hasFilters ? "text-fg" : "text-muted hover:text-fg"
            }`}
          >
            <Search className="h-5 w-5" />
            {hasFilters ? (
              <span className="absolute right-2.5 top-2.5 h-2 w-2 rounded-full bg-fg" />
            ) : null}
          </button>

          <button
            type="button"
            onClick={onOpenTrash}
            aria-label={
              trashedCount > 0
                ? `${t("navigation.trash")}: ${t("tasks.trash.count", {
                    count: trashedCount,
                    formattedCount: String(trashedCount),
                  })}`
                : t("navigation.trash")
            }
            className="inline-flex h-11 w-11 items-center justify-center rounded-[8px] text-muted transition-colors hover:text-fg cursor-pointer touch-manipulation"
          >
            <Trash2 className="h-5 w-5" />
          </button>
        </div>
      </div>
    </header>
  );
}
