import { useEffect } from "react";
import { useAccount } from "@/features/account/AccountProvider";
import { useLockEnabled } from "@/features/lock/LockGate";
import { useLanguage } from "@/i18n";
import { refreshWidget } from "@/platform/homeWidget";
import { useThemeChoice } from "@/ui/theme";

/** Redraws the widget when something it shows changes. */
export function WidgetRefresher() {
  const { store, tasks } = useAccount();
  const language = useLanguage();
  const locked = useLockEnabled();
  const { choice } = useThemeChoice();
  useEffect(() => {
    void refreshWidget(store).catch(() => undefined);
  }, [store, tasks, language, locked, choice]);
  return null;
}
