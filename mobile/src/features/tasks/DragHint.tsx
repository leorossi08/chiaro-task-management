import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";
import { prefs } from "@/platform/prefs";
import { Text } from "@/ui/Text";
import { useColors } from "@/ui/theme";

const KEY = "chiaro.dragHint.seen";

/** Whether to still teach dragging, and how to stop: once per phone. */
export function useDragHint() {
  const [visible, setVisible] = useState(() => prefs.get(KEY) !== "1");
  function dismiss() {
    if (!visible) return;
    setVisible(false);
    prefs.set(KEY, "1");
  }
  return { visible, dismiss };
}

/** A balloon under the first card. */
export function DragHint({ onDismiss }: { onDismiss: () => void }) {
  const { t } = useTranslation();
  const colors = useColors();
  return (
    <View style={{ marginTop: 10, padding: 12, borderRadius: 8, backgroundColor: colors.fg }}>
      <View
        style={{
          position: "absolute",
          top: -4,
          left: 24,
          width: 8,
          height: 8,
          backgroundColor: colors.fg,
          transform: [{ rotate: "45deg" }],
        }}
      />
      <Text size={13} color="bg">
        {t("tasks.dragHint.phone")}
      </Text>
      <Pressable
        role="button"
        onPress={onDismiss}
        style={{ alignSelf: "flex-end", minHeight: 44, justifyContent: "center", marginBottom: -10 }}
      >
        <Text size={13} font="mono" color="bg" style={{ textDecorationLine: "underline" }}>
          {t("tasks.dragHint.dismiss")}
        </Text>
      </Pressable>
    </View>
  );
}
