import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { DeletionPage, PrivacyPage } from "./features/public/PublicPage";
import i18n, { isSupportedLanguage, readSavedLanguage, setDocumentTitleKey } from "./shared/i18n";
import { applySavedTheme } from "./shared/theme/theme";
import "./index.css";

// Pages with an address of their own, open to anyone: the app store links to them.
const rootEl = document.getElementById("root");
if (!rootEl) {
  throw new Error("Root element #root not found");
}

const deletion = rootEl.dataset.page === "deletion";
// The store page in another language links with "?lang=en-US".
const asked = new URLSearchParams(window.location.search).get("lang");

applySavedTheme();
setDocumentTitleKey(deletion ? "publicPages.deletionTitle" : "publicPages.privacyTitle");
void i18n.changeLanguage(isSupportedLanguage(asked) ? asked : (readSavedLanguage() ?? "pt-BR"));

createRoot(rootEl).render(<StrictMode>{deletion ? <DeletionPage /> : <PrivacyPage />}</StrictMode>);
