import { useTranslation } from "react-i18next";

interface LogoProps {
  /** "inline" = barras na altura do texto; "stacked" = barras acima do nome. */
  variant?: "inline" | "stacked";
  /** The logo scales with the font size. */
  className?: string;
  /** Draws the bars and brings in the name when it appears. */
  animated?: boolean;
}

const BARS = ["bg-logo-1", "bg-logo-2", "bg-fg"];

const NAME = "chiaro";

export function Logo({ variant = "inline", className = "text-xl", animated = false }: LogoProps) {
  const { t } = useTranslation();
  const stacked = variant === "stacked";

  return (
    <span
      role="img"
      aria-label={t("app.brand")}
      className={`inline-flex select-none font-medium leading-none tracking-tight text-fg ${
        stacked ? "flex-col items-center gap-[0.35em]" : "items-baseline gap-[0.25em]"
      } ${animated ? "logo-animated" : ""} ${className}`}
    >
      <span aria-hidden="true" className="relative inline-flex gap-[0.13em]">
        {animated ? (
          <>
            <span className="logo-card" />
            <span className="logo-card" />
          </>
        ) : null}
        {BARS.map((bar) => (
          <span
            key={bar}
            className={`logo-bar relative inline-block w-[0.22em] rounded-[0.05em] ${bar} ${
              stacked ? "h-[0.95em]" : "h-[0.68em]"
            }`}
          />
        ))}
      </span>
      <span aria-hidden="true">
        {animated
          ? [...NAME].map((letter) => (
              <span key={letter} className="logo-letter">
                {letter}
              </span>
            ))
          : NAME}
      </span>
    </span>
  );
}

/** Just the three Chiaro column bars, used in the compact mobile header. */
export function LogoBars({ className = "h-[22px]" }: { className?: string }) {
  const { t } = useTranslation();
  return (
    <span
      role="img"
      aria-label={t("app.brand")}
      className={`inline-flex shrink-0 items-stretch gap-[3px] ${className}`}
    >
      {BARS.map((bar) => (
        <span key={bar} className={`w-[5px] rounded-[2px] ${bar}`} />
      ))}
    </span>
  );
}
