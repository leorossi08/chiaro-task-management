import { useTranslation } from "react-i18next";
import { SCENES } from "./scene";
import { SceneIcon } from "./SceneIcon";
import { setScene, useScene } from "./theme";

export function ScenePicker() {
  const { t } = useTranslation();
  const current = useScene();

  return (
    <div role="group" aria-label={t("theme.scene")} className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {SCENES.map((scene) => (
        <button
          key={scene}
          type="button"
          aria-pressed={current === scene}
          onClick={() => setScene(scene)}
          className={`inline-flex h-11 items-center justify-center gap-1.5 cursor-pointer touch-manipulation whitespace-nowrap rounded-[8px] border px-3 text-sm text-fg ${
            current === scene ? "border-fg ring-1 ring-fg" : "border-line-strong"
          }`}
        >
          <SceneIcon scene={scene} />
          {t(`theme.scenes.${scene}`)}
        </button>
      ))}
    </div>
  );
}
