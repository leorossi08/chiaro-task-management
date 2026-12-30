import { useTranslation } from "react-i18next";
import { useNow } from "@/features/tasks/useNow";
import { formatDay, formatTime } from "./format";
import { useLanguage } from "./index";

/** Writes a moment as in "hoje 14:05". */
export function useMoment() {
  const { t } = useTranslation();
  const language = useLanguage();
  const now = useNow();
  return (iso: string) => {
    const date = new Date(iso);
    const day = formatDay(date, language, t("mobile.days", { returnObjects: true }), now);
    return `${day} ${formatTime(date, language)}`;
  };
}
