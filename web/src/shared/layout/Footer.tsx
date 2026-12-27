import { useTranslation } from "react-i18next";
import { formatNumber } from "../i18n/format";
import { getActiveLanguage } from "../i18n/index";

interface FooterProps {
  activeTasksCount?: number;
  overdueTasksCount?: number;
  onOpenShortcuts?: () => void;
  minimal?: boolean;
}

export function Footer({
  activeTasksCount = 0,
  overdueTasksCount = 0,
  onOpenShortcuts,
  minimal = false,
}: FooterProps) {
  const { t, i18n } = useTranslation();
  const locale =
    i18n.language === "pt-BR" || i18n.language === "en-US"
      ? i18n.language
      : getActiveLanguage();

  return (
    <footer className="shrink-0 border-t border-[#262626] bg-black text-xs text-[#71717a] pb-safe">
      <div className="flex min-h-10 w-full flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-2 sm:px-5">
        <div className="flex items-center gap-2 font-mono">
          <span className="text-[#a1a1aa]">{t("app.brand")}</span>
          <span className="text-[#52525b]">·</span>
          <span>{t("app.version")}</span>
          <span className="hidden text-[#52525b] md:inline">·</span>
          <span className="hidden font-sans text-[#71717a] md:inline">{t("app.tagline")}</span>
        </div>

        {!minimal ? (
          <div className="flex items-center gap-2 font-mono">
            <span>
              {t("footer.activeSummary", {
                count: activeTasksCount,
                formattedCount: formatNumber(activeTasksCount, locale),
              })}
            </span>
            {overdueTasksCount > 0 ? (
              <>
                <span className="text-[#52525b]">·</span>
                <span className="text-[#f87171]">
                  {t("footer.overdueSummary", {
                    count: overdueTasksCount,
                    formattedCount: formatNumber(overdueTasksCount, locale),
                  })}
                </span>
              </>
            ) : null}
            {onOpenShortcuts ? (
              <>
                <span className="fine-pointer-only hidden text-[#52525b] sm:inline">·</span>
                <button
                  type="button"
                  onClick={onOpenShortcuts}
                  className="fine-pointer-only hidden text-[#a1a1aa] hover:text-[#fafafa] cursor-pointer sm:inline"
                >
                  {t("footer.shortcutsHint")}
                </button>
              </>
            ) : null}
          </div>
        ) : null}
      </div>
    </footer>
  );
}
