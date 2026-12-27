import { forwardRef, type InputHTMLAttributes } from "react";

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string | null;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { label, error, id, className = "", ...rest },
  ref,
) {
  return (
    <div className="flex flex-col gap-1.5">
      {label ? (
        <label htmlFor={id} className="font-mono text-xs uppercase tracking-wider text-[#a1a1aa]">
          {label}
        </label>
      ) : null}
      <input
        ref={ref}
        id={id}
        className={`h-11 sm:h-9 w-full rounded-[8px] border bg-[#0a0a0a] px-3 text-base sm:text-sm text-[#fafafa] placeholder:text-[#71717a] transition-colors focus:border-[#fafafa] focus:outline-none ${
          error ? "border-[#ef4444]" : "border-[#262626]"
        } ${className}`}
        {...rest}
      />
      {error ? <p className="text-xs text-[#f87171]">{error}</p> : null}
    </div>
  );
});
