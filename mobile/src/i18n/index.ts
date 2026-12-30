import { enUS } from "@web/shared/i18n/locales/en-US";
import { itIT } from "@web/shared/i18n/locales/it-IT";
import { ptBR } from "@web/shared/i18n/locales/pt-BR";
import { getLocales } from "expo-localization";
import i18n from "i18next";
import { initReactI18next, useTranslation } from "react-i18next";
import { prefs } from "@/platform/prefs";
import type { AppLanguage } from "./format";
import { strings } from "./strings";

const KEY = "chiaro.locale";

export const LANGUAGES: { value: AppLanguage; label: string }[] = [
  { value: "pt-BR", label: "Português" },
  { value: "en-US", label: "English" },
  { value: "it-IT", label: "Italiano" },
];

export const resources = {
  "pt-BR": { translation: { ...ptBR, mobile: strings["pt-BR"] } },
  "en-US": { translation: { ...enUS, mobile: strings["en-US"] } },
  "it-IT": { translation: { ...itIT, mobile: strings["it-IT"] } },
};

declare module "i18next" {
  interface CustomTypeOptions {
    defaultNS: "translation";
    resources: (typeof resources)["pt-BR"];
  }
}

const isLanguage = (value: string | null): value is AppLanguage =>
  LANGUAGES.some((language) => language.value === value);

/** The saved choice, or the phone's language, or English. */
function initialLanguage(): AppLanguage {
  const saved = prefs.get(KEY);
  if (isLanguage(saved)) return saved;
  const code = getLocales()[0]?.languageCode;
  return LANGUAGES.find(({ value }) => value.startsWith(`${code}-`))?.value ?? "en-US";
}

void i18n.use(initReactI18next).init({
  resources,
  lng: initialLanguage(),
  fallbackLng: "en-US",
  interpolation: { escapeValue: false },
  react: { useSuspense: false },
});

export function changeLanguage(language: AppLanguage) {
  prefs.set(KEY, language);
  void i18n.changeLanguage(language);
}

/** For code outside of React. */
export const appLanguage = (): AppLanguage =>
  isLanguage(i18n.language) ? i18n.language : "en-US";

export function useLanguage(): AppLanguage {
  useTranslation();
  return appLanguage();
}

/** The message for an error code of the API. The app's own wording comes first. */
export function errorMessage(code: string): string {
  const key = [`mobile.errors.${code}`, `errors.${code}`].find((entry) => i18n.exists(entry));
  return i18n.t((key ?? "errors.unknown_error") as "errors.unknown_error");
}
