import Lock from "lucide-react-native/icons/lock";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { AppState, BackHandler, Modal, ScrollView } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AuthForm } from "@/features/account/AuthForm";
import { useAccount } from "@/features/account/AccountProvider";
import { biometrics } from "@/platform/biometrics";
import { Button } from "@/ui/Button";
import { Text } from "@/ui/Text";
import { useColors } from "@/ui/theme";
import { lock } from "./lock";

/** A quick look at another app does not lock this one. */
const GRACE_MS = 60_000;

export const useLockEnabled = () => useSyncExternalStore(lock.subscribe, lock.enabled);

/**
 * Asks for the fingerprint before showing an account, on opening and after a while away.
 * While the logo covers the screen, the question waits.
 */
export function LockGate({ covered, children }: { covered: boolean; children: ReactNode }) {
  const [locked, setLocked] = useState(lock.enabled);
  const opened = useRef(!locked);
  const unlock = useCallback(() => {
    opened.current = true;
    setLocked(false);
  }, []);

  useEffect(() => {
    let left: number | null = null;
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "background") left = Date.now();
      if (state !== "active" || left === null) return;
      if (lock.enabled() && Date.now() - left >= GRACE_MS) setLocked(true);
      left = null;
    });
    return () => subscription.remove();
  }, []);

  if (locked && !opened.current) return <LockScreen covered={covered} onUnlock={unlock} />;
  return (
    <>
      {children}
      {/* Above everything, without losing a form that was being filled in. */}
      <Modal
        visible={locked}
        animationType="none"
        statusBarTranslucent
        navigationBarTranslucent
        onRequestClose={() => BackHandler.exitApp()}
      >
        <LockScreen covered={covered} onUnlock={unlock} />
      </Modal>
    </>
  );
}

function LockScreen({ covered, onUnlock }: { covered: boolean; onUnlock: () => void }) {
  const { t } = useTranslation();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { user } = useAccount();
  /** Without a fingerprint or PIN on the phone, the account's password opens the app. */
  const [password, setPassword] = useState(false);

  const ask = useCallback(async () => {
    if (!(await biometrics.available())) return setPassword(true);
    if (await biometrics.ask(t("mobile.lock.prompt"))) onUnlock();
  }, [t, onUnlock]);

  useEffect(() => {
    if (!covered) void ask();
  }, [covered, ask]);

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{
        flexGrow: 1,
        justifyContent: "center",
        gap: 16,
        padding: 24,
        paddingTop: insets.top + 24,
        paddingBottom: insets.bottom + 24,
      }}
    >
      <Lock size={28} color={colors.muted} style={{ alignSelf: "center" }} />
      <Text role="heading" size={20} font="semibold" style={{ textAlign: "center" }}>
        {t("mobile.lock.locked")}
      </Text>
      {password ? (
        <>
          <Text color="muted" style={{ textAlign: "center" }}>
            {t("mobile.lock.password")}
          </Text>
          <AuthForm
            lockedEmail={user.email}
            onDone={() => {
              lock.set(false);
              onUnlock();
            }}
          />
        </>
      ) : (
        <Button variant="primary" label={t("mobile.lock.unlock")} onPress={() => void ask()} />
      )}
    </ScrollView>
  );
}
