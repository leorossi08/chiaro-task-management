import { useTranslation } from "react-i18next";
import { changeAppLanguage, getActiveLanguage, type AppLanguage } from "./index";

function BrazilFlag() {
  return (
    <svg
      aria-hidden="true"
      width="16"
      height="11"
      viewBox="0 0 20 14"
      className="shrink-0 rounded-[2px]"
    >
      <rect width="20" height="14" fill="#009b3a" />
      <polygon points="10,2 18,7 10,12 2,7" fill="#ffdf00" />
      <circle cx="10" cy="7" r="2.8" fill="#002776" />
      <path d="M7.6 6.7c1.6-.6 3.3-.4 4.8.5" stroke="#ffffff" strokeWidth="0.7" fill="none" />
    </svg>
  );
}

function UsFlag() {
  return (
    <svg
      aria-hidden="true"
      width="16"
      height="11"
      viewBox="0 0 20 14"
      className="shrink-0 rounded-[2px]"
    >
      <rect width="20" height="14" fill="#b22234" />
      <path
        d="M0 2.5h20M0 5.5h20M0 8.5h20M0 11.5h20"
        stroke="#ffffff"
        strokeWidth="1.2"
      />
      <rect width="9" height="7.5" fill="#3c3b6e" />
      <circle cx="2.5" cy="2.2" r="0.6" fill="#ffffff" />
      <circle cx="5.0" cy="2.2" r="0.6" fill="#ffffff" />
      <circle cx="7.2" cy="2.2" r="0.6" fill="#ffffff" />
      <circle cx="3.7" cy="4.0" r="0.6" fill="#ffffff" />
      <circle cx="6.2" cy="4.0" r="0.6" fill="#ffffff" />
      <circle cx="2.5" cy="5.7" r="0.6" fill="#ffffff" />
      <circle cx="5.0" cy="5.7" r="0.6" fill="#ffffff" />
      <circle cx="7.2" cy="5.7" r="0.6" fill="#ffffff" />
    </svg>
  );
}

const OPTIONS: ReadonlyArray<{
  code: AppLanguage;
  shortKey: "language.ptBR.short" | "language.enUS.short";
  labelKey: "language.ptBR.label" | "language.enUS.label";
}> = [
  { code: "pt-BR", shortKey: "language.ptBR.short", labelKey: "language.ptBR.label" },
  { code: "en-US", shortKey: "language.enUS.short", labelKey: "language.enUS.label" },
];

export function LanguageToggle() {
  const { t, i18n } = useTranslation();
  const active: AppLanguage =
    i18n.language === "pt-BR" || i18n.language === "en-US"
      ? i18n.language
      : getActiveLanguage();

  return (
    <div
      role="group"
      aria-label={t("language.groupLabel")}
      className="inline-flex items-center gap-1"
    >
      {OPTIONS.map((option) => {
        const isActive = active === option.code;
        return (
          <button
            key={option.code}
            type="button"
            aria-pressed={isActive}
            aria-label={t(option.labelKey)}
            onClick={() => {
              void changeAppLanguage(option.code);
            }}
            className={`inline-flex h-8 items-center gap-1.5 rounded-[8px] border bg-transparent px-2 font-mono text-xs transition-colors cursor-pointer touch-manipulation select-none focus-visible:outline-1 focus-visible:outline-[#fafafa] focus-visible:outline-offset-2 ${
              isActive
                ? "border-[#fafafa] text-[#fafafa]"
                : "border-transparent text-[#a1a1aa] hover:text-[#fafafa]"
            }`}
          >
            {option.code === "pt-BR" ? <BrazilFlag /> : <UsFlag />}
            <span>{t(option.shortKey)}</span>
          </button>
        );
      })}
    </div>
  );
}
