import { useState, type ReactNode } from "react";
import { TextInput, View, type TextInputProps } from "react-native";
import { FONTS, Label } from "./Text";
import { useColors } from "./theme";

interface FieldProps extends TextInputProps {
  label: string;
  /** Sits inside the box, on the right. */
  trailing?: ReactNode;
}

export function Field({ label, trailing, multiline, style, ...props }: FieldProps) {
  const colors = useColors();
  const [focused, setFocused] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      <Label>{label}</Label>
      <View
        style={{
          flexDirection: "row",
          borderWidth: 1,
          borderRadius: 8,
          borderColor: focused ? colors.fg : colors.line,
          backgroundColor: colors.surface,
        }}
      >
        <TextInput
          aria-label={label}
          multiline={multiline}
          placeholderTextColor={colors.subtle}
          style={[
            {
              flex: 1,
              minWidth: 0,
              minHeight: multiline ? 120 : 48,
              paddingHorizontal: 14,
              paddingVertical: 12,
              fontFamily: FONTS.regular,
              fontSize: 16,
              color: colors.fg,
              textAlignVertical: multiline ? "top" : "center",
              outlineStyle: "none" as "solid", // The box shows the focus. Only matters in the browser.
            },
            style,
          ]}
          {...props}
          onFocus={(event) => {
            setFocused(true);
            props.onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            props.onBlur?.(event);
          }}
        />
        {trailing}
      </View>
    </View>
  );
}
