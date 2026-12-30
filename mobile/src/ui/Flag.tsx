import type { AppLanguage } from "@/i18n/format";
import Svg, { Circle, Path, Rect } from "react-native-svg";

/** Drawn, like on the site (web/src/shared/i18n/LanguageToggle.tsx): not every system has flag emoji. */
export function Flag({ language }: { language: AppLanguage }) {
  return (
    <Svg width={20} height={14} viewBox="0 0 20 14" aria-hidden>
      {language === "pt-BR" ? (
        <>
          <Rect width={20} height={14} rx={2} fill="#009b3a" />
          <Path d="M10 2l8 5-8 5-8-5z" fill="#ffdf00" />
          <Circle cx={10} cy={7} r={2.8} fill="#002776" />
          <Path d="M7.6 6.7c1.6-.6 3.3-.4 4.8.5" stroke="#ffffff" strokeWidth={0.7} fill="none" />
        </>
      ) : language === "en-US" ? (
        <>
          <Rect width={20} height={14} rx={2} fill="#b22234" />
          <Path d="M0 2.5h20M0 5.5h20M0 8.5h20M0 11.5h20" stroke="#ffffff" strokeWidth={1.2} />
          <Rect width={9} height={7.5} fill="#3c3b6e" />
          {[
            [2.5, 2.2],
            [5, 2.2],
            [7.2, 2.2],
            [3.7, 4],
            [6.2, 4],
            [2.5, 5.7],
            [5, 5.7],
            [7.2, 5.7],
          ].map(([x, y]) => (
            <Circle key={`${x}-${y}`} cx={x} cy={y} r={0.6} fill="#ffffff" />
          ))}
        </>
      ) : (
        <>
          <Rect width={20} height={14} rx={2} fill="#f4f5f0" />
          <Rect width={6.67} height={14} fill="#008c45" />
          <Rect x={13.33} width={6.67} height={14} fill="#cd212a" />
        </>
      )}
    </Svg>
  );
}
