import { Pressable } from "react-native";
import { Text } from "./Text";

export function TextLink({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      role="link"
      onPress={onPress}
      style={{ minHeight: 44, alignItems: "center", justifyContent: "center" }}
    >
      <Text size={14} color="muted" style={{ textDecorationLine: "underline" }}>
        {label}
      </Text>
    </Pressable>
  );
}
