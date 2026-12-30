import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Field } from "@/ui/Field";
import { FONTS } from "@/ui/Text";
import { TextLink } from "@/ui/TextLink";

interface CodeFieldProps {
  value: string;
  onChange: (code: string) => void;
  onSubmit: () => void;
}

/** The code from the authenticator app or, without it, a recovery code. */
export function CodeField({ value, onChange, onSubmit }: CodeFieldProps) {
  const { t } = useTranslation();
  const [recovery, setRecovery] = useState(false);
  return (
    <>
      {recovery ? (
        <Field
          key="recovery"
          label={t("twoFactor.recoveryCode")}
          placeholder="XXXX-XXXX-XXXX-XXXX"
          value={value}
          onChangeText={onChange}
          onSubmitEditing={onSubmit}
          autoCapitalize="characters"
          autoComplete="off"
          autoCorrect={false}
          maxLength={40}
          style={{ fontFamily: FONTS.mono }}
        />
      ) : (
        <AppCodeField value={value} onChange={onChange} onSubmit={onSubmit} />
      )}
      <TextLink
        label={t(recovery ? "twoFactor.useApp" : "twoFactor.useRecovery")}
        onPress={() => {
          setRecovery(!recovery);
          onChange("");
        }}
      />
    </>
  );
}

export function AppCodeField({ value, onChange, onSubmit }: CodeFieldProps) {
  const { t } = useTranslation();
  return (
    <Field
      label={t("twoFactor.code")}
      placeholder="000000"
      value={value}
      onChangeText={onChange}
      onSubmitEditing={onSubmit}
      inputMode="numeric"
      autoComplete="one-time-code"
      maxLength={7}
      style={{ fontFamily: FONTS.mono }}
    />
  );
}
