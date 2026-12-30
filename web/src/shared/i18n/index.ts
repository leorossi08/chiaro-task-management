import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import { enUS } from "./locales/en-US";
import { itIT } from "./locales/it-IT";
import { ptBR } from "./locales/pt-BR";

export const SUPPORTED_LANGUAGES = ["pt-BR", "en-US", "it-IT"] as const;
export type AppLanguage = (typeof SUPPORTED_LANGUAGES)[number];

export const STORAGE_KEY = "chiaro:locale";
export const defaultNS = "translation" as const;

export const resources = {
  "pt-BR": { translation: ptBR },
  "en-US": { translation: enUS },
  "it-IT": { translation: itIT },
} as const;

export function isSupportedLanguage(value: string | null | undefined): value is AppLanguage {
  return SUPPORTED_LANGUAGES.some((language) => language === value);
}

export function normalizeNavigatorLanguage(raw: string | null | undefined): AppLanguage {
  if (!raw) return "en-US";
  const language = raw.trim().toLowerCase();
  if (language.startsWith("pt")) return "pt-BR";
  if (language.startsWith("it")) return "it-IT";
  return "en-US";
}

export function readSavedLanguage(storage?: Pick<Storage, "getItem"> | null): AppLanguage | null {
  try {
    const target = storage === undefined ? window.localStorage : storage;
    if (!target) return null;
    const saved = target.getItem(STORAGE_KEY);
    return isSupportedLanguage(saved) ? saved : null;
  } catch {
    return null;
  }
}

export function persistLanguage(
  language: AppLanguage,
  storage?: Pick<Storage, "setItem"> | null,
): void {
  try {
    const target = storage === undefined ? window.localStorage : storage;
    target?.setItem(STORAGE_KEY, language);
  } catch {
    // Ignore storage errors (private browsing, disabled storage, SSR)
  }
}

export function resolveInitialLanguage(options?: {
  storage?: Pick<Storage, "getItem"> | null;
  navigatorLanguages?: readonly string[];
  navigatorLanguage?: string;
}): AppLanguage {
  const saved = readSavedLanguage(options?.storage);
  if (saved) return saved;

  const languages =
    options?.navigatorLanguages ??
    (typeof navigator !== "undefined" ? navigator.languages : undefined);
  if (languages && languages.length > 0) {
    const first = languages.find((entry) => Boolean(entry?.trim()));
    if (first) return normalizeNavigatorLanguage(first);
  }

  const single =
    options?.navigatorLanguage ??
    (typeof navigator !== "undefined" ? navigator.language : undefined);
  if (single) return normalizeNavigatorLanguage(single);

  return "en-US";
}

let titleKey: "app.documentTitle" | "publicPages.privacyTitle" | "publicPages.deletionTitle" =
  "app.documentTitle";

/** For the pages that are not the board, such as the privacy policy. */
export function setDocumentTitleKey(key: typeof titleKey): void {
  titleKey = key;
  syncDocumentLanguage(getActiveLanguage());
}

export function syncDocumentLanguage(language: AppLanguage): void {
  if (typeof document === "undefined") return;
  document.documentElement.lang = language;
  document.title = i18n.t(titleKey, { lng: language });
}

export function getActiveLanguage(): AppLanguage {
  return isSupportedLanguage(i18n.language) ? i18n.language : "en-US";
}

export async function changeAppLanguage(language: AppLanguage): Promise<void> {
  persistLanguage(language);
  await i18n.changeLanguage(language);
  syncDocumentLanguage(language);
}

const initialLanguage = resolveInitialLanguage();

void i18n.use(initReactI18next).init({
  resources,
  lng: initialLanguage,
  fallbackLng: "en-US",
  supportedLngs: [...SUPPORTED_LANGUAGES],
  defaultNS,
  interpolation: {
    escapeValue: false,
  },
  react: {
    useSuspense: false,
  },
});

syncDocumentLanguage(initialLanguage);

i18n.on("languageChanged", (lng) => {
  if (isSupportedLanguage(lng)) {
    syncDocumentLanguage(lng);
  }
});

export default i18n;
