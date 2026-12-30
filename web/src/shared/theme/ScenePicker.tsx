import { useTranslation } from "react-i18next";
import { SCENES } from "./scene";
import { setScene, useScene } from "./theme";

export function ScenePicker() {
  const { t } = useTranslation();
  const current = useScene();

  return (
    <div role="group" aria-label={t("theme.scene")} className="flex flex-wrap gap-2">
      {SCENES.map((scene) => (
        <button
          key={scene}
          type="button"
          aria-pressed={current === scene}
          onClick={() => setScene(scene)}
          className={`h-11 flex-1 cursor-pointer touch-manipulation whitespace-nowrap rounded-[8px] border px-3 text-sm text-fg ${
            current === scene ? "border-fg ring-1 ring-fg" : "border-line-strong"
          }`}
        >
          {t(`theme.scenes.${scene}`)}
        </button>
      ))}
    </div>
  );
}
