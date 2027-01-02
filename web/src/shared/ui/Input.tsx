import { forwardRef, type InputHTMLAttributes, type ReactNode } from "react";

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string | null;
  /** Sits inside the field, on the right. */
  trailing?: ReactNode;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { label, error, id, trailing, className = "", ...rest },
  ref,
) {
  return (
    <div className="flex flex-col gap-1.5">
      {label ? (
        <label htmlFor={id} className="font-mono text-xs uppercase tracking-wider text-muted">
          {label}
        </label>
      ) : null}
      <div className="relative">
        <input
          ref={ref}
          id={id}
          className={`h-11 sm:h-9 w-full rounded-[8px] border bg-surface px-3 text-base sm:text-sm text-fg placeholder:text-subtle transition-colors focus:border-fg focus:outline-none ${
            error ? "border-danger-strong" : "border-line"
          } ${className}`}
          {...rest}
        />
        {trailing}
      </div>
      {error ? <p className="text-xs text-danger">{error}</p> : null}
    </div>
  );
});
