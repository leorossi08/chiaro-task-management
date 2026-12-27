import type { ButtonHTMLAttributes, ReactNode } from "react";

type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "sm" | "md";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  children: ReactNode;
}

const VARIANT_CLASSES: Record<Variant, string> = {
  primary:
    "bg-fg text-bg border border-fg hover:bg-fg-hover hover:border-fg-hover font-medium",
  secondary:
    "bg-transparent text-fg border border-line hover:border-faint hover:bg-surface",
  ghost:
    "bg-transparent text-muted border border-transparent hover:text-fg hover:bg-surface",
  danger:
    "bg-transparent text-danger border border-danger-line hover:bg-danger-bg hover:border-danger-strong",
};

const SIZE_CLASSES: Record<Size, string> = {
  sm: "h-10 sm:h-8 px-3 text-xs gap-1.5",
  md: "h-11 sm:h-9 px-4 text-sm gap-2",
};

export function Button({
  variant = "secondary",
  size = "md",
  className = "",
  type = "button",
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center rounded-[8px] transition-colors cursor-pointer touch-manipulation select-none disabled:opacity-40 disabled:cursor-not-allowed ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}
