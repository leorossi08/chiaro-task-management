import { useTranslation } from "react-i18next";

interface LogoProps {
  /** "lockup" = símbolo + nome; "mark" = só o símbolo. */
  variant?: "lockup" | "mark";
  className?: string;
}

export function Logo({ variant = "lockup", className = "h-6 w-auto" }: LogoProps) {
  const { t } = useTranslation();
  const src = variant === "lockup" ? "/brand/lockup-dark-bg.svg" : "/brand/mark-dark-bg.svg";
  return <img src={src} alt={t("app.brand")} className={className} draggable={false} />;
}
