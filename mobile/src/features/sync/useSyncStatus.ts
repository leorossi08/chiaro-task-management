import { useTranslation } from "react-i18next";
import { useAccount } from "@/features/account/AccountProvider";
import { useUnsentNotes } from "@/features/notes/useNotes";

/** One line that says how the sync is going, the most important first. */
export function useSyncStatus(): { label: string; tone: "ok" | "waiting" | "problem" } {
  const { t } = useTranslation();
  const { outbox, sync, needsLogin } = useAccount();
  const refused = outbox.filter((item) => item.error !== null).length;
  const pending = outbox.length - refused + useUnsentNotes().count;

  if (needsLogin) return { label: t("mobile.sync.status.login"), tone: "problem" };
  if (sync.problem === "outdated") {
    return { label: t("mobile.sync.status.outdated"), tone: "problem" };
  }
  if (refused > 0) {
    return { label: t("mobile.sync.status.refused", { count: refused }), tone: "problem" };
  }
  const waiting = t("mobile.sync.status.pending", { count: pending });
  if (sync.problem === "offline" || sync.problem === "server") {
    const label = t(`mobile.sync.status.${sync.problem}`);
    return { label: pending > 0 ? `${label} · ${waiting}` : label, tone: "waiting" };
  }
  if (sync.running) return { label: t("mobile.sync.status.syncing"), tone: "waiting" };
  if (pending > 0) return { label: waiting, tone: "waiting" };
  return { label: t("mobile.sync.status.synced"), tone: "ok" };
}
