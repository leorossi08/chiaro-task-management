import type { TextareaHTMLAttributes } from "react";

interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
}

export function Textarea({ label, id, className = "", ...rest }: TextareaProps) {
  return (
    <div className="flex flex-col gap-1.5">
      {label ? (
        <label htmlFor={id} className="font-mono text-xs uppercase tracking-wider text-[#a1a1aa]">
          {label}
        </label>
      ) : null}
      <textarea
        id={id}
        className={`w-full rounded-[8px] border border-[#262626] bg-[#0a0a0a] p-3 text-base sm:text-sm text-[#fafafa] placeholder:text-[#71717a] transition-colors focus:border-[#fafafa] focus:outline-none resize-y ${className}`}
        {...rest}
      />
    </div>
  );
}
