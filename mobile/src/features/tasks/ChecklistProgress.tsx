import { checklistProgress } from "@web/shared/lib/checklist";
import ListChecks from "lucide-react-native/icons/list-checks";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { Text } from "@/ui/Text";
import { useColors } from "@/ui/theme";

/** How far the checklist of a task is. Nothing when it has none. */
export function ChecklistProgress({ description }: { description: string }) {
  const { t } = useTranslation();
  const colors = useColors();
  const { done, total } = checklistProgress(description);
  if (!total) return null;
  const complete = done === total;
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
      <ListChecks size={13} color={colors.subtle} />
      <View
        role="progressbar"
        aria-label={t("tasks.card.checklist")}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={done}
        style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: colors.hover }}
      >
        <View
          style={{
            width: `${(done / total) * 100}%`,
            height: 4,
            borderRadius: 2,
            backgroundColor: complete ? colors.done : colors.muted,
          }}
        />
      </View>
      <Text size={12} font="mono" color={complete ? "done" : "muted"}>
        {done}/{total}
      </Text>
    </View>
  );
}
