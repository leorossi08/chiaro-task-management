import Eye from "lucide-react-native/icons/eye";
import EyeOff from "lucide-react-native/icons/eye-off";
import { useState, type ComponentProps } from "react";
import { useTranslation } from "react-i18next";
import { IconButton } from "./Button";
import { Field } from "./Field";

type PasswordFieldProps = Omit<ComponentProps<typeof Field>, "label" | "trailing">;

export function PasswordField(props: PasswordFieldProps) {
  const { t } = useTranslation();
  const [visible, setVisible] = useState(false);
  return (
    <Field
      label={t("auth.fields.password")}
      secureTextEntry={!visible}
      autoCapitalize="none"
      autoCorrect={false}
      autoComplete="current-password"
      maxLength={128}
      trailing={
        <IconButton
          icon={visible ? EyeOff : Eye}
          label={t(visible ? "mobile.auth.hidePassword" : "mobile.auth.showPassword")}
          onPress={() => setVisible(!visible)}
        />
      }
      {...props}
    />
  );
}
