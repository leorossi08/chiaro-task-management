import { View } from "react-native";
import { useColors } from "./theme";

/** The three bars, each one lighter, like the columns of the board. */
export function LogoBars({ height }: { height: number }) {
  const colors = useColors();
  return (
    <View style={{ flexDirection: "row", gap: height * 0.19 }}>
      {[colors.logo1, colors.logo2, colors.fg].map((color) => (
        <View
          key={color}
          style={{
            width: height * 0.25,
            height,
            borderRadius: height * 0.06,
            backgroundColor: color,
          }}
        />
      ))}
    </View>
  );
}
