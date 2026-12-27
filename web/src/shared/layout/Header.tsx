import { Logo } from "../ui/Logo";
import { Menu, PanelLeftClose, PanelLeftOpen, Plus, User } from "lucide-react";
import { useTranslation } from "react-i18next";
import { LanguageToggle } from "../i18n/LanguageToggle";
import { ThemeToggle } from "../theme/ThemeToggle";
import { Button } from "../ui/Button";

interface HeaderProps {
  sectionLabel: string;
  userName?: string;
  sidebarCollapsed: boolean;
  mobileMenuOpen: boolean;
  onToggleSidebar: () => void;
  onToggleMobileMenu: () => void;
  onBrandClick: () => void;
  onOpenProfile: () => void;
  onNewTask: () => void;
}

export function Header({
  sectionLabel,
  userName,
  sidebarCollapsed,
  mobileMenuOpen,
  onToggleSidebar,
  onToggleMobileMenu,
  onBrandClick,
  onOpenProfile,
  onNewTask,
}: HeaderProps) {
  const { t } = useTranslation();

  return (
    <header className="sticky top-0 z-30 shrink-0 border-b border-line bg-bg/95 pt-safe backdrop-blur-sm">
      <div className="flex h-14 w-full items-center justify-between gap-2 px-3 sm:px-5">
        <div className="flex min-w-0 items-center gap-2">
          {/* Mobile / Tablet drawer trigger (< 1024px) */}
          <button
            type="button"
            onClick={onToggleMobileMenu}
            aria-expanded={mobileMenuOpen}
            aria-controls="chiaro-mobile-sidebar"
            aria-label={mobileMenuOpen ? t("navigation.closeMenu") : t("navigation.openMenu")}
            className="inline-flex h-9 w-9 items-center justify-center rounded-[8px] border border-line text-muted hover:border-faint hover:text-fg cursor-pointer touch-manipulation lg:hidden"
          >
            <Menu className="h-4 w-4" />
          </button>

          {/* Desktop accordion sidebar toggle (>= 1024px) */}
          <button
            type="button"
            onClick={onToggleSidebar}
            aria-expanded={!sidebarCollapsed}
            aria-controls="chiaro-sidebar"
            aria-label={
              sidebarCollapsed ? t("navigation.expandSidebar") : t("navigation.collapseSidebar")
            }
            title={
              sidebarCollapsed ? t("navigation.expandSidebar") : t("navigation.collapseSidebar")
            }
            className="hidden h-8 w-8 items-center justify-center rounded-[8px] border border-line text-muted hover:border-faint hover:text-fg cursor-pointer lg:inline-flex"
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <PanelLeftClose className="h-4 w-4" />
            )}
          </button>

          <button
            type="button"
            onClick={onBrandClick}
            className="cursor-pointer"
          >
            <Logo />
          </button>

          <span className="hidden font-mono text-xs text-faint sm:inline">/</span>
          <span className="hidden truncate font-mono text-xs text-muted sm:inline">
            {sectionLabel}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
          <LanguageToggle />
          <div className="hidden sm:block">
            <ThemeToggle />
          </div>

          <Button
            variant="secondary"
            size="sm"
            onClick={onOpenProfile}
            aria-label={t("auth.profile.openLabel")}
            className="hidden sm:inline-flex"
          >
            <User className="h-3.5 w-3.5" />
            <span className="hidden max-w-[140px] truncate md:inline">{userName}</span>
          </Button>

          <Button
            variant="primary"
            size="md"
            onClick={onNewTask}
            className="h-9 px-2.5 sm:px-4 text-xs sm:text-sm"
          >
            <Plus className="h-4 w-4 shrink-0" />
            <span className="hidden sm:inline">{t("tasks.newTask")}</span>
            <span className="sm:hidden">{t("tasks.newTaskShort")}</span>
          </Button>
        </div>
      </div>
    </header>
  );
}
