import { ThemeToggle } from "../theme/ThemeToggle";
import { Logo } from "../ui/Logo";
import {
  AlertCircle,
  BarChart3,
  ChevronDown,
  ChevronRight,
  Keyboard,
  LayoutGrid,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  Tag,
  Trash2,
  User,
  X,
} from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { formatNumber } from "../i18n/format";
import { getActiveLanguage } from "../i18n/index";

interface SidebarProps {
  collapsed: boolean;
  mobileOpen: boolean;
  activeView: "board" | "trash" | "stats";
  overdueActive: boolean;
  selectedTag: string;
  tags: string[];
  activeTasksCount: number;
  overdueTasksCount: number;
  userName?: string;
  onToggleCollapsed: () => void;
  onExpandDesktop: () => void;
  onCloseMobile: () => void;
  onSelectBoard: () => void;
  onSelectOverdue: () => void;
  onSelectStats: () => void;
  onSelectTrash: () => void;
  onSelectTag: (tag: string) => void;
  onOpenShortcuts: () => void;
  onOpenSettings: () => void;
  onOpenProfile: () => void;
}

export function Sidebar({
  collapsed,
  mobileOpen,
  activeView,
  overdueActive,
  selectedTag,
  tags,
  activeTasksCount,
  overdueTasksCount,
  userName,
  onToggleCollapsed,
  onExpandDesktop,
  onCloseMobile,
  onSelectBoard,
  onSelectOverdue,
  onSelectStats,
  onSelectTrash,
  onSelectTag,
  onOpenShortcuts,
  onOpenSettings,
  onOpenProfile,
}: SidebarProps) {
  const { t, i18n } = useTranslation();
  const [tagsOpen, setTagsOpen] = useState(true);
  const locale =
    i18n.language === "pt-BR" || i18n.language === "en-US"
      ? i18n.language
      : getActiveLanguage();

  const isBoardSelected = activeView === "board" && !overdueActive && !selectedTag;
  const isOverdueSelected = activeView === "board" && overdueActive;
  const isTrashSelected = activeView === "trash";

  function renderNavContent(isCompact: boolean, closeAfterAction: boolean) {
    const run = (fn: () => void) => () => {
      fn();
      if (closeAfterAction) onCloseMobile();
    };

    const itemBase = `flex w-full items-center rounded-[8px] border text-sm transition-colors cursor-pointer touch-manipulation ${
      isCompact ? "h-10 justify-center px-0" : "h-9 justify-between gap-2 px-2.5"
    }`;

    return (
      <div className="flex flex-1 flex-col justify-between gap-4 overflow-y-auto thin-scrollbar p-2.5">
        <nav aria-label={t("navigation.sidebarLabel")} className="flex flex-col gap-1">
          <button
            type="button"
            onClick={run(onSelectBoard)}
            aria-current={isBoardSelected ? "page" : undefined}
            aria-label={t("navigation.board")}
            title={isCompact ? t("navigation.board") : undefined}
            className={`${itemBase} ${
              isBoardSelected
                ? "border-line bg-surface text-fg"
                : "border-transparent text-muted hover:bg-surface hover:text-fg"
            }`}
          >
            <span className="flex min-w-0 items-center gap-2.5">
              <LayoutGrid className="h-4 w-4 shrink-0" />
              {!isCompact ? <span className="truncate">{t("navigation.board")}</span> : null}
            </span>
            {!isCompact ? (
              <span className="font-mono text-xs text-subtle">
                {formatNumber(activeTasksCount, locale)}
              </span>
            ) : null}
          </button>

          <button
            type="button"
            onClick={run(onSelectOverdue)}
            aria-current={isOverdueSelected ? "page" : undefined}
            aria-label={t("navigation.overdue")}
            title={isCompact ? t("navigation.overdue") : undefined}
            className={`${itemBase} ${
              isOverdueSelected
                ? "border-danger-line bg-danger-bg text-danger"
                : "border-transparent text-muted hover:bg-surface hover:text-fg"
            }`}
          >
            <span className="flex min-w-0 items-center gap-2.5">
              <AlertCircle
                className={`h-4 w-4 shrink-0 ${overdueTasksCount > 0 ? "text-danger" : ""}`}
              />
              {!isCompact ? <span className="truncate">{t("navigation.overdue")}</span> : null}
            </span>
            {!isCompact && overdueTasksCount > 0 ? (
              <span className="font-mono text-xs text-danger">
                {formatNumber(overdueTasksCount, locale)}
              </span>
            ) : null}
          </button>

          <button
            type="button"
            onClick={run(onSelectStats)}
            aria-current={activeView === "stats" ? "page" : undefined}
            aria-label={t("navigation.stats")}
            title={isCompact ? t("navigation.stats") : undefined}
            className={`${itemBase} ${
              activeView === "stats"
                ? "border-line bg-surface text-fg"
                : "border-transparent text-muted hover:bg-surface hover:text-fg"
            }`}
          >
            <span className="flex min-w-0 items-center gap-2.5">
              <BarChart3 className="h-4 w-4 shrink-0" />
              {!isCompact ? <span className="truncate">{t("navigation.stats")}</span> : null}
            </span>
          </button>

          <button
            type="button"
            onClick={run(onSelectTrash)}
            aria-current={isTrashSelected ? "page" : undefined}
            aria-label={t("navigation.trash")}
            title={isCompact ? t("navigation.trash") : undefined}
            className={`${itemBase} ${
              isTrashSelected
                ? "border-line bg-surface text-fg"
                : "border-transparent text-muted hover:bg-surface hover:text-fg"
            }`}
          >
            <span className="flex min-w-0 items-center gap-2.5">
              <Trash2 className="h-4 w-4 shrink-0" />
              {!isCompact ? <span className="truncate">{t("navigation.trash")}</span> : null}
            </span>
          </button>

          {/* Collapsible Tags Accordion inside Sidebar */}
          <div className="mt-3 border-t border-hover pt-3">
            <button
              type="button"
              onClick={() => {
                if (isCompact) {
                  onExpandDesktop();
                  setTagsOpen(true);
                } else {
                  setTagsOpen((prev) => !prev);
                }
              }}
              aria-expanded={isCompact ? false : tagsOpen}
              aria-label={t("navigation.tagsSection")}
              title={isCompact ? t("navigation.tagsSection") : undefined}
              className={`flex w-full items-center rounded-[8px] text-subtle hover:bg-surface hover:text-fg transition-colors cursor-pointer touch-manipulation ${
                isCompact
                  ? "h-10 justify-center px-0"
                  : "h-8 justify-between px-2.5 font-mono text-xs uppercase tracking-wider"
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Tag className="h-3.5 w-3.5 shrink-0" />
                {!isCompact ? <span>{t("navigation.tagsSection")}</span> : null}
              </span>
              {!isCompact ? (
                tagsOpen ? (
                  <ChevronDown className="h-3.5 w-3.5" />
                ) : (
                  <ChevronRight className="h-3.5 w-3.5" />
                )
              ) : null}
            </button>

            {!isCompact && tagsOpen ? (
              <div className="mt-1 flex flex-col gap-0.5 pl-2">
                {tags.length === 0 ? (
                  <p className="px-2.5 py-1.5 text-xs text-faint">{t("navigation.noTags")}</p>
                ) : (
                  <>
                    {selectedTag ? (
                      <button
                        type="button"
                        onClick={run(() => onSelectTag(""))}
                        className="flex h-8 w-full items-center rounded-[8px] px-2.5 text-left font-mono text-xs text-muted hover:bg-surface hover:text-fg cursor-pointer"
                      >
                        {t("navigation.allTags")}
                      </button>
                    ) : null}
                    {tags.map((tag) => {
                      const active = activeView === "board" && selectedTag === tag;
                      return (
                        <button
                          key={tag}
                          type="button"
                          onClick={run(() => onSelectTag(active ? "" : tag))}
                          aria-pressed={active}
                          className={`flex h-8 w-full items-center gap-2 rounded-[8px] border px-2.5 text-left font-mono text-xs transition-colors cursor-pointer ${
                            active
                              ? "border-line bg-surface text-fg"
                              : "border-transparent text-muted hover:bg-surface hover:text-fg"
                          }`}
                        >
                          <span className="text-faint">#</span>
                          <span className="truncate">{tag}</span>
                        </button>
                      );
                    })}
                  </>
                )}
              </div>
            ) : null}
          </div>
        </nav>

        <div className="flex flex-col gap-1 border-t border-hover pt-2.5">
          <button
            type="button"
            onClick={run(onOpenShortcuts)}
            aria-label={t("navigation.shortcuts")}
            title={isCompact ? t("navigation.shortcuts") : undefined}
            className={`fine-pointer-only ${itemBase} border-transparent text-muted hover:bg-surface hover:text-fg`}
          >
            <span className="flex min-w-0 items-center gap-2.5">
              <Keyboard className="h-4 w-4 shrink-0" />
              {!isCompact ? <span className="truncate">{t("navigation.shortcuts")}</span> : null}
            </span>
          </button>

          <button
            type="button"
            onClick={run(onOpenSettings)}
            aria-label={t("navigation.settings")}
            title={isCompact ? t("navigation.settings") : undefined}
            className={`${itemBase} border-transparent text-muted hover:bg-surface hover:text-fg`}
          >
            <span className="flex min-w-0 items-center gap-2.5">
              <Settings className="h-4 w-4 shrink-0" />
              {!isCompact ? <span className="truncate">{t("navigation.settings")}</span> : null}
            </span>
          </button>

          <button
            type="button"
            onClick={run(onOpenProfile)}
            aria-label={t("navigation.profile")}
            title={isCompact ? userName || t("navigation.profile") : undefined}
            className={`${itemBase} border-transparent text-muted hover:bg-surface hover:text-fg`}
          >
            <span className="flex min-w-0 items-center gap-2.5">
              <User className="h-4 w-4 shrink-0" />
              {!isCompact ? (
                <span className="truncate">{userName || t("navigation.profile")}</span>
              ) : null}
            </span>
          </button>

          {!closeAfterAction ? (
            <button
              type="button"
              onClick={onToggleCollapsed}
              aria-expanded={!collapsed}
              aria-label={
                collapsed ? t("navigation.expandSidebar") : t("navigation.collapseSidebar")
              }
              title={collapsed ? t("navigation.expandSidebar") : t("navigation.collapseSidebar")}
              className={`${itemBase} border-transparent text-subtle hover:bg-surface hover:text-fg`}
            >
              <span className="flex min-w-0 items-center gap-2.5">
                {collapsed ? (
                  <PanelLeftOpen className="h-4 w-4 shrink-0" />
                ) : (
                  <PanelLeftClose className="h-4 w-4 shrink-0" />
                )}
                {!isCompact ? (
                  <span className="truncate text-xs">{t("navigation.collapseSidebar")}</span>
                ) : null}
              </span>
            </button>
          ) : null}
        </div>
      </div>
    );
  }

  return (
    <>
      {/* Desktop collapsible accordion rail (>= 1024px) */}
      <aside
        id="chiaro-sidebar"
        data-testid="desktop-sidebar"
        data-collapsed={collapsed ? "true" : "false"}
        className={`hidden shrink-0 flex-col border-r border-line bg-sunken transition-[width] duration-200 ease-out lg:flex ${
          collapsed ? "w-16" : "w-[236px]"
        }`}
      >
        {renderNavContent(collapsed, false)}
      </aside>

      {/* Mobile & Tablet slide-over drawer (< 1024px) */}
      {mobileOpen ? (
        <div
          className="fixed inset-0 z-50 flex bg-black/75 lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label={t("navigation.sidebarLabel")}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) onCloseMobile();
          }}
        >
          <aside
            id="chiaro-mobile-sidebar"
            data-testid="mobile-sidebar"
            className="flex h-full w-[272px] max-w-[85vw] flex-col border-r border-line bg-sunken pt-safe pb-safe"
          >
            <div className="flex h-14 shrink-0 items-center justify-between border-b border-line px-4">
              <Logo />
              <div className="ml-auto mr-1.5 sm:hidden">
                <ThemeToggle />
              </div>
              <button
                type="button"
                onClick={onCloseMobile}
                aria-label={t("navigation.closeMenu")}
                className="inline-flex h-9 w-9 items-center justify-center rounded-[8px] text-muted hover:bg-surface hover:text-fg cursor-pointer touch-manipulation"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {renderNavContent(false, true)}
          </aside>
        </div>
      ) : null}
    </>
  );
}
