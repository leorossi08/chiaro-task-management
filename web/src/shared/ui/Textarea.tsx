import type { TextareaHTMLAttributes } from "react";

interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
}

export function Textarea({ label, id, className = "", ...rest }: TextareaProps) {
  return (
    <div className="flex flex-col gap-1.5">
      {label ? (
        <label htmlFor={id} className="font-mono text-xs uppercase tracking-wider text-muted">
          {label}
        </label>
      ) : null}
      <textarea
        id={id}
        className={`w-full rounded-[8px] border border-line bg-surface p-3 text-base sm:text-sm text-fg placeholder:text-subtle transition-colors focus:border-fg focus:outline-none resize-y ${className}`}
        {...rest}
      />
    </div>
  );
}
