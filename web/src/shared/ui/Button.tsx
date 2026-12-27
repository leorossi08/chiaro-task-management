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
    "bg-[#fafafa] text-black border border-[#fafafa] hover:bg-[#e4e4e7] hover:border-[#e4e4e7] font-medium",
  secondary:
    "bg-transparent text-[#fafafa] border border-[#262626] hover:border-[#52525b] hover:bg-[#0a0a0a]",
  ghost:
    "bg-transparent text-[#a1a1aa] border border-transparent hover:text-[#fafafa] hover:bg-[#0a0a0a]",
  danger:
    "bg-transparent text-[#f87171] border border-[#7f1d1d] hover:bg-[#1f0a0a] hover:border-[#ef4444]",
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
