import { Text as NativeText, type TextProps as NativeProps } from "react-native";
import { useColors, useFontSize, type Colors } from "./theme";

export const FONTS = {
  regular: "Inter-Regular",
  medium: "Inter-Medium",
  semibold: "Inter-SemiBold",
  mono: "JetBrainsMono-Regular",
};

export interface TextProps extends NativeProps {
  size?: number;
  font?: keyof typeof FONTS;
  color?: keyof Colors;
}

export function Text({ size = 16, font = "regular", color = "fg", style, ...props }: TextProps) {
  const colors = useColors();
  const { fontScale } = useFontSize();
  const scaled = Math.round(size * fontScale * 10) / 10;
  return (
    <NativeText
      style={[
        { fontFamily: FONTS[font], fontSize: scaled, lineHeight: scaled * 1.4, color: colors[color] },
        style,
      ]}
      {...props}
    />
  );
}

/** The small uppercase label above a field or a group. */
export function Label({ children }: { children: string }) {
  return (
    <Text size={12} font="mono" color="muted" style={{ letterSpacing: 0.6 }}>
      {children.toUpperCase()}
    </Text>
  );
}
