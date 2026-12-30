import Plus from "lucide-react-native/icons/plus";
import { useTranslation } from "react-i18next";
import { Pressable, type PressableProps } from "react-native";
import { useColors } from "@/ui/theme";

/** Floats over the list, within reach of the thumb. */
export function NewTaskButton({ disabled, ...props }: Pick<PressableProps, "disabled" | "onPress">) {
  const { t } = useTranslation();
  const colors = useColors();
  return (
    <Pressable
      role="button"
      aria-label={t("tasks.newTask")}
      disabled={disabled}
      style={({ pressed }) => ({
        position: "absolute",
        right: 16,
        bottom: 16,
        width: 56,
        height: 56,
        borderRadius: 28,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: colors.fg,
        opacity: pressed || disabled ? 0.8 : 1,
      })}
      {...props}
    >
      <Plus size={24} color={colors.bg} />
    </Pressable>
  );
}
