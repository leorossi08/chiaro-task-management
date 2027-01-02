import { Moon, Sun } from "lucide-react";
import { useTranslation } from "react-i18next";
import { setTheme, useTheme } from "./theme";

export function ThemeToggle() {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const label = theme === "dark" ? t("theme.useLight") : t("theme.useDark");

  function toggle() {
    setTheme(theme === "dark" ? "light" : "dark");
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={label}
      title={label}
      className="inline-flex h-11 w-11 shrink-0 cursor-pointer touch-manipulation items-center justify-center rounded-[8px] border border-line text-muted hover:border-faint hover:text-fg sm:h-8 sm:w-8"
    >
      {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
    </button>
  );
}
