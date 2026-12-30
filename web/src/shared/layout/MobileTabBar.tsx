import { BarChart3, CalendarDays, Columns3, User } from "lucide-react";
import { useTranslation } from "react-i18next";
import { formatTime } from "../../features/pomodoro/timer";
import { TomatoIcon } from "../../features/pomodoro/TomatoIcon";
import type { ViewMode } from "../../features/tasks/types";

interface MobileTabBarProps {
  activeView: ViewMode;
  pomodoroRunning: boolean;
  pomodoroLeft: number;
  onSelectBoard: () => void;
  onSelectCalendar: () => void;
  onSelectPomodoro: () => void;
  onSelectStats: () => void;
  onSelectProfile: () => void;
}

/** Bottom 5-tab navigation bar shown on phones, matching the Chiaro mobile app. */
export function MobileTabBar({
  activeView,
  pomodoroRunning,
  pomodoroLeft,
  onSelectBoard,
  onSelectCalendar,
  onSelectPomodoro,
  onSelectStats,
  onSelectProfile,
}: MobileTabBarProps) {
  const { t } = useTranslation();

  const tabs = [
    {
      id: "board",
      label: t("navigation.board"),
      active: activeView === "board" || activeView === "trash",
      onClick: onSelectBoard,
      icon: <Columns3 className="h-5 w-5" />,
      mono: false,
    },
    {
      id: "calendar",
      label: t("navigation.calendar"),
      active: activeView === "today" || activeView === "week" || activeView === "calendar",
      onClick: onSelectCalendar,
      icon: <CalendarDays className="h-5 w-5" />,
      mono: false,
    },
    {
      id: "pomodoro",
      label: pomodoroRunning ? formatTime(pomodoroLeft) : t("navigation.pomodoro"),
      ariaLabel: t("navigation.pomodoro"),
      active: activeView === "pomodoro",
      onClick: onSelectPomodoro,
      icon: <TomatoIcon className="h-[22px] w-[22px]" />,
      mono: pomodoroRunning,
    },
    {
      id: "stats",
      label: t("navigation.stats"),
      active: activeView === "stats",
      onClick: onSelectStats,
      icon: <BarChart3 className="h-5 w-5" />,
      mono: false,
    },
    {
      id: "profile",
      label: t("navigation.profile"),
      active: activeView === "profile",
      onClick: onSelectProfile,
      icon: <User className="h-5 w-5" />,
      mono: false,
    },
  ];

  return (
    <nav
      aria-label={t("navigation.sidebarLabel")}
      data-testid="mobile-tab-bar"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-bg/95 backdrop-blur-sm pb-[env(safe-area-inset-bottom,0px)] sm:hidden"
    >
      <div className="grid h-[60px] grid-cols-5">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={tab.onClick}
            aria-label={tab.ariaLabel ?? tab.label}
            aria-current={tab.active ? "page" : undefined}
            className={`flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer touch-manipulation ${
              tab.active ? "text-fg" : "text-subtle hover:text-muted"
            }`}
          >
            {tab.icon}
            <span
              className={`max-w-full truncate px-1 text-[10px] leading-none tracking-[-0.02em] ${
                tab.mono ? "font-mono" : ""
              }`}
            >
              {tab.label}
            </span>
          </button>
        ))}
      </div>
    </nav>
  );
}
