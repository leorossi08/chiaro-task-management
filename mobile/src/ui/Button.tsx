import type { LucideIcon } from "lucide-react-native";
import type { ReactNode } from "react";
import { ActivityIndicator, Pressable, type PressableProps } from "react-native";
import { Text } from "./Text";
import { useColors } from "./theme";

interface ButtonProps extends Omit<PressableProps, "children" | "style"> {
  label: string;
  variant?: "primary" | "outline" | "danger";
  loading?: boolean;
}

export function Button({ label, variant = "outline", loading, disabled, ...props }: ButtonProps) {
  const colors = useColors();
  const primary = variant === "primary";
  const danger = variant === "danger";
  const off = disabled || loading;
  return (
    <Pressable
      role="button"
      aria-disabled={Boolean(off)}
      aria-busy={loading}
      disabled={off}
      style={({ pressed }) => ({
        minHeight: 48,
        paddingHorizontal: 16,
        paddingVertical: 10,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: primary ? colors.fg : danger ? colors.dangerLine : colors.line,
        backgroundColor: primary ? colors.fg : danger ? colors.dangerBg : "transparent",
        alignItems: "center",
        justifyContent: "center",
        opacity: off ? 0.5 : pressed ? 0.8 : 1,
      })}
      {...props}
    >
      {loading ? (
        <ActivityIndicator color={primary ? colors.bg : colors.fg} />
      ) : (
        <Text
          font="medium"
          color={primary ? "bg" : danger ? "danger" : "fg"}
          style={{ textAlign: "center" }}
        >
          {label}
        </Text>
      )}
    </Pressable>
  );
}

interface IconButtonProps extends Omit<PressableProps, "children" | "style"> {
  icon: LucideIcon;
  label: string;
}

export function IconButton({ icon: Icon, label, ...props }: IconButtonProps) {
  const colors = useColors();
  return (
    <Pressable
      role="button"
      aria-label={label}
      style={({ pressed }) => ({
        width: 48,
        height: 48,
        borderRadius: 8,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: pressed ? colors.hover : "transparent",
      })}
      {...props}
    >
      <Icon size={20} color={colors.muted} />
    </Pressable>
  );
}

interface RowProps extends Omit<PressableProps, "children" | "style"> {
  icon: LucideIcon;
  label: string;
  /** Shown on the right, in small type. */
  detail?: string;
  /** A small drawing before the detail. */
  mark?: ReactNode;
  danger?: boolean;
}

/** A line of a menu. */
export function Row({ icon: Icon, label, detail, mark, danger, disabled, ...props }: RowProps) {
  const colors = useColors();
  return (
    <Pressable
      role="button"
      disabled={disabled}
      aria-disabled={Boolean(disabled)}
      style={({ pressed }) => ({
        minHeight: 52,
        paddingHorizontal: 12,
        gap: 14,
        borderRadius: 8,
        flexDirection: "row",
        alignItems: "center",
        opacity: disabled ? 0.4 : 1,
        backgroundColor: pressed ? colors.hover : "transparent",
      })}
      {...props}
    >
      <Icon size={20} color={danger ? colors.danger : colors.muted} />
      <Text color={danger ? "danger" : "fg"} style={{ flex: 1 }}>
        {label}
      </Text>
      {mark}
      {detail ? (
        <Text size={12} font="mono" color="muted">
          {detail}
        </Text>
      ) : null}
    </Pressable>
  );
}
