import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./shared/i18n";
import { App } from "./App";
import { syncThemeColor } from "./shared/theme/theme";
import "./index.css";

const rootEl = document.getElementById("root");
if (!rootEl) {
  throw new Error("Root element #root not found");
}

syncThemeColor();

createRoot(rootEl).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
