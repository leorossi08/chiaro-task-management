import { Eye, EyeOff } from "lucide-react";
import { useState, type ComponentProps } from "react";
import { useTranslation } from "react-i18next";
import { Input } from "./Input";

/** A password field with a button to read what was typed. */
export function PasswordInput(props: Omit<ComponentProps<typeof Input>, "type" | "trailing">) {
  const { t } = useTranslation();
  const [visible, setVisible] = useState(false);
  const label = visible ? t("auth.fields.hidePassword") : t("auth.fields.showPassword");
  const Icon = visible ? EyeOff : Eye;

  return (
    <Input
      {...props}
      type={visible ? "text" : "password"}
      autoCapitalize="none"
      autoCorrect="off"
      spellCheck={false}
      className="pr-11"
      trailing={
        <button
          type="button"
          onClick={() => setVisible((value) => !value)}
          aria-label={label}
          aria-controls={props.id}
          title={label}
          className="absolute inset-y-0 right-0 inline-flex w-11 cursor-pointer touch-manipulation items-center justify-center rounded-[8px] text-muted hover:text-fg"
        >
          <Icon className="h-4 w-4" aria-hidden="true" />
        </button>
      }
    />
  );
}
