import { useTranslation } from "react-i18next";
import { FONT_SIZES, setFontSize, useFontSize, type FontSize } from "./theme";

const PREVIEW_CLASS: Record<FontSize, string> = {
  small: "text-xs",
  medium: "text-sm",
  large: "text-base",
};

export function FontSizePicker() {
  const { t } = useTranslation();
  const current = useFontSize();

  return (
    <div
      role="group"
      aria-label={t("theme.fontSize")}
      className="grid grid-cols-3 gap-1 rounded-[8px] border border-line bg-surface p-1"
    >
      {FONT_SIZES.map((size) => {
        const selected = current === size;
        return (
          <button
            key={size}
            type="button"
            aria-pressed={selected}
            onClick={() => setFontSize(size)}
            className={`flex h-10 flex-col items-center justify-center rounded-[6px] transition-colors cursor-pointer touch-manipulation ${
              selected ? "bg-fg font-medium text-bg" : "text-muted hover:text-fg"
            }`}
          >
            <span className={PREVIEW_CLASS[size]}>{t(`theme.fontSizes.${size}`)}</span>
          </button>
        );
      })}
    </div>
  );
}
