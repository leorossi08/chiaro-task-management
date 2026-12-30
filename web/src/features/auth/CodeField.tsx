import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Input } from "../../shared/ui/Input";

interface CodeFieldProps {
  id: string;
  value: string;
  onChange: (code: string) => void;
  autoFocus?: boolean;
  /** Under the field, about the kind of code asked for. */
  hint?: (recovery: boolean) => string;
}

/** The code from the authenticator app or, without the phone, a recovery code. */
export function CodeField({ id, value, onChange, autoFocus, hint }: CodeFieldProps) {
  const { t } = useTranslation();
  const [recovery, setRecovery] = useState(false);

  return (
    <div className="flex flex-col gap-2">
      {hint ? <p className="text-sm text-muted">{hint(recovery)}</p> : null}
      <Input
        // Another keyboard: the field must be a new one for the phone to change it.
        key={recovery ? "recovery" : "app"}
        id={id}
        label={t(recovery ? "twoFactor.recoveryCode" : "twoFactor.code")}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required
        autoFocus={autoFocus || recovery}
        autoComplete={recovery ? "off" : "one-time-code"}
        autoCapitalize={recovery ? "characters" : "off"}
        inputMode={recovery ? "text" : "numeric"}
        spellCheck={false}
        placeholder={recovery ? "XXXX-XXXX-XXXX-XXXX" : "000000"}
        minLength={6}
        maxLength={recovery ? 40 : 7}
        className="font-mono"
      />
      <button
        type="button"
        onClick={() => {
          setRecovery(!recovery);
          onChange("");
        }}
        className="cursor-pointer self-start text-xs text-muted underline hover:text-fg"
      >
        {t(recovery ? "twoFactor.useApp" : "twoFactor.useRecovery")}
      </button>
    </div>
  );
}
