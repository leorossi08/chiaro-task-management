import { Check } from "lucide-react";
import type { ReactElement } from "react";
import { useTranslation } from "react-i18next";
import { changeAppLanguage, getActiveLanguage, isSupportedLanguage, type AppLanguage } from "./index";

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

function ItalyFlag() {
  return (
    <svg
      aria-hidden="true"
      width="16"
      height="11"
      viewBox="0 0 20 14"
      className="shrink-0 rounded-[2px]"
    >
      <rect width="20" height="14" fill="#f4f5f0" />
      <rect width="6.67" height="14" fill="#008c45" />
      <rect x="13.33" width="6.67" height="14" fill="#cd212a" />
    </svg>
  );
}

const OPTIONS: ReadonlyArray<{
  code: AppLanguage;
  Flag: () => ReactElement;
  shortKey: `language.${"ptBR" | "enUS" | "itIT"}.short`;
  labelKey: `language.${"ptBR" | "enUS" | "itIT"}.label`;
}> = [
  {
    code: "pt-BR",
    Flag: BrazilFlag,
    shortKey: "language.ptBR.short",
    labelKey: "language.ptBR.label",
  },
  {
    code: "en-US",
    Flag: UsFlag,
    shortKey: "language.enUS.short",
    labelKey: "language.enUS.label",
  },
  {
    code: "it-IT",
    Flag: ItalyFlag,
    shortKey: "language.itIT.short",
    labelKey: "language.itIT.label",
  },
];

export function LanguageFlag({ language }: { language: AppLanguage }) {
  const Flag = OPTIONS.find((option) => option.code === language)!.Flag;
  return <Flag />;
}

interface LanguageToggleProps {
  /** Shows the full language names, for places with room such as the settings. */
  fullLabels?: boolean;
}

export function LanguageToggle({ fullLabels = false }: LanguageToggleProps) {
  const { t, i18n } = useTranslation();
  const active = isSupportedLanguage(i18n.language) ? i18n.language : getActiveLanguage();

  return (
    <div
      role="group"
      aria-label={t("language.groupLabel")}
      className={fullLabels ? "flex flex-col gap-2" : "inline-flex items-center gap-1"}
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
            className={`inline-flex items-center rounded-[8px] border bg-transparent transition-colors cursor-pointer touch-manipulation select-none focus-visible:outline-1 focus-visible:outline-fg focus-visible:outline-offset-2 ${
              fullLabels ? "h-11 gap-2 px-3 text-sm sm:h-10" : "h-8 gap-1.5 px-2 font-mono text-xs"
            } ${
              isActive
                ? "border-fg text-fg"
                : `${fullLabels ? "border-line" : "border-transparent"} text-muted hover:text-fg`
            }`}
          >
            <option.Flag />
            {fullLabels ? (
              <>
                <span>{t(option.labelKey)}</span>
                {isActive ? <Check className="ml-auto h-4 w-4" aria-hidden="true" /> : null}
              </>
            ) : (
              <span className="hidden sm:inline">{t(option.shortKey)}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}
