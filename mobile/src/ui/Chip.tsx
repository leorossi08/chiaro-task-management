import X from "lucide-react-native/icons/x";
import { Pressable } from "react-native";
import { Text } from "./Text";
import { useColors } from "./theme";

interface ChipProps {
  text: string;
  /** What a tap does, for screen readers. */
  label: string;
  onPress: () => void;
}

/** Something that was added and that a tap takes away. */
export function Chip({ text, label, onPress }: ChipProps) {
  const colors = useColors();
  return (
    <Pressable
      role="button"
      aria-label={label}
      onPress={onPress}
      style={{
        minHeight: 44,
        alignSelf: "flex-start",
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        paddingHorizontal: 12,
        borderWidth: 1,
        borderRadius: 8,
        borderColor: colors.line,
      }}
    >
      <Text size={13} font="mono" style={{ flexShrink: 1 }}>
        {text}
      </Text>
      <X size={14} color={colors.muted} />
    </Pressable>
  );
}
