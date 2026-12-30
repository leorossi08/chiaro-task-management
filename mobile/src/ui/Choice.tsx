import type { ReactNode } from "react";
import { Pressable, View } from "react-native";
import { Label, Text } from "./Text";
import { useColors } from "./theme";

interface ChoiceProps<T extends string> {
  label: string;
  value: T;
  options: { value: T; label: string; icon?: (selected: boolean) => ReactNode }[];
  onChange: (value: T) => void;
  /** Each option takes only the room it needs, in as many lines as necessary. */
  wrap?: boolean;
  /** Left out where a title right above already says it. */
  hideLabel?: boolean;
}

/** One of a few options, all visible. */
export function Choice<T extends string>({ label, value, options, onChange, wrap, hideLabel }: ChoiceProps<T>) {
  const colors = useColors();
  return (
    <View style={{ gap: 6 }}>
      {hideLabel ? null : <Label>{label}</Label>}
      <View role="radiogroup" aria-label={label} style={{ flexDirection: "row", flexWrap: wrap ? "wrap" : "nowrap", gap: 8 }}>
        {options.map((option) => {
          const selected = option.value === value;
          return (
            <Pressable
              key={option.value}
              role="radio"
              aria-checked={selected}
              onPress={() => onChange(option.value)}
              style={{
                ...(wrap ? { paddingHorizontal: 14 } : { flex: 1, padding: 6 }),
                minHeight: 48,
                borderRadius: 8,
                borderWidth: 1,
                borderColor: selected ? colors.fg : colors.line,
                backgroundColor: selected ? colors.hover : "transparent",
                flexDirection: "row",
                gap: 6,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {option.icon?.(selected)}
              <Text size={14} color={selected ? "fg" : "muted"} style={{ textAlign: "center" }}>
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
