import Svg, { Path } from "react-native-svg";

/** The site's tomato. */
export function TomatoIcon({ size, color = "#ef4444" }: { size: number; color?: string }) {
  return (
    <Svg
      viewBox="0 0 64 64"
      width={size}
      height={size}
      fill="none"
      stroke={color}
      strokeWidth={4}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <Path d="M32 20c14-3 24 6 24 18 0 13-11 20-24 20S8 51 8 38c0-12 10-21 24-18z" />
      <Path d="M32 20l-10-5M32 20l10-5M32 20l-7 8M32 20l7 8M32 20c0-6 1-9 5-13" />
    </Svg>
  );
}
