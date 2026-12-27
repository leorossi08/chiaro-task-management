import { useTranslation } from "react-i18next";

interface LogoProps {
  /** "inline" = barras na altura do texto; "stacked" = barras acima do nome. */
  variant?: "inline" | "stacked";
  /** The logo scales with the font size. */
  className?: string;
}

const BARS = ["bg-logo-1", "bg-logo-2", "bg-fg"];

export function Logo({ variant = "inline", className = "text-xl" }: LogoProps) {
  const { t } = useTranslation();
  const stacked = variant === "stacked";

  return (
    <span
      role="img"
      aria-label={t("app.brand")}
      className={`inline-flex select-none font-medium leading-none tracking-tight text-fg ${
        stacked ? "flex-col items-center gap-[0.35em]" : "items-baseline gap-[0.25em]"
      } ${className}`}
    >
      <span aria-hidden="true" className="inline-flex gap-[0.13em]">
        {BARS.map((bar) => (
          <span
            key={bar}
            className={`inline-block w-[0.22em] rounded-[0.05em] ${bar} ${
              stacked ? "h-[0.95em]" : "h-[0.68em]"
            }`}
          />
        ))}
      </span>
      <span aria-hidden="true">chiaro</span>
    </span>
  );
}
