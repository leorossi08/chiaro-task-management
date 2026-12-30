import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import i18n, { readSavedLanguage } from "./shared/i18n";
import { App } from "./App";
import { SceneBackground } from "./shared/theme/SceneBackground";
import { syncThemeColor } from "./shared/theme/theme";
import "./index.css";

const rootEl = document.getElementById("root");
if (!rootEl) {
  throw new Error("Root element #root not found");
}

syncThemeColor();
// Portuguese until the person picks another language in the settings.
void i18n.changeLanguage(readSavedLanguage() ?? "pt-BR");

createRoot(rootEl).render(
  <StrictMode>
    <SceneBackground />
    <App />
  </StrictMode>,
);
