import { useFonts } from "expo-font";
import { SplashScreen, Stack, useRouter } from "expo-router";
import { setOptions as setSplashOptions } from "expo-splash-screen";
import { useCallback, useEffect, useRef, useState } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { session } from "@/currentSession";
import { AccountProvider, useAccountReady, useSession } from "@/features/account/AccountProvider";
import { lock } from "@/features/lock/lock";
import { LockGate } from "@/features/lock/LockGate";
import { notes } from "@/features/notes/notes";
import { RemindersProvider } from "@/features/reminders/Reminders";
import "@/i18n";
import { refreshWidget } from "@/platform/homeWidget";
import { sharedText } from "@/platform/incomingShare";
import { LaunchLogo } from "@/ui/LaunchLogo";
import { ToastProvider } from "@/ui/Toast";
import { AppTheme } from "@/ui/theme";

SplashScreen.preventAutoHideAsync();
// The animated logo starts on the same background, so there is nothing to blend.
setSplashOptions({ duration: 0 });
void session.boot();

export default function RootLayout() {
  const [fontsReady, fontsError] = useFonts({
    "Inter-Regular": require("../../../web/public/fonts/Inter-Regular.otf"),
    "Inter-Medium": require("../../../web/public/fonts/Inter-Medium.otf"),
    "Inter-SemiBold": require("../../../web/public/fonts/Inter-SemiBold.otf"),
    "JetBrainsMono-Regular": require("../../../web/public/fonts/JetBrainsMono-Regular.ttf"),
  });
  const [launched, setLaunched] = useState(false);
  const endLaunch = useCallback(() => setLaunched(true), []);
  if (!fontsReady && !fontsError) return null;
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <AppTheme>
          <ToastProvider>
            <AccountProvider>
              <RemindersProvider>
                <Screens launched={launched} />
                {launched ? null : <Launch onEnd={endLaunch} />}
              </RemindersProvider>
            </AccountProvider>
          </ToastProvider>
        </AppTheme>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

function useWaiting() {
  const { phase } = useSession();
  const ready = useAccountReady();
  return phase === "loading" || (phase === "ready" && !ready);
}

/** Covers the screens while they load. */
function Launch({ onEnd }: { onEnd: () => void }) {
  const waiting = useWaiting();
  return <LaunchLogo ready={!waiting} onEnd={onEnd} />;
}

function Screens({ launched }: { launched: boolean }) {
  const { phase } = useSession();
  const waiting = useWaiting();

  // Something shared while signed out waits for the sign-in.
  const router = useRouter();
  const wasSignedOut = useRef(false);
  useEffect(() => {
    if (phase === "signedOut") wasSignedOut.current = true;
    if (phase !== "ready" || waiting || !wasSignedOut.current) return;
    wasSignedOut.current = false;
    if (sharedText()) router.push("/share");
  }, [phase, waiting, router]);

  useEffect(() => {
    if (phase !== "signedOut") return;
    // The lock and the notes belong to who signed out, and the widget must forget their tasks.
    lock.set(false);
    notes.forget();
    void refreshWidget(null);
  }, [phase]);

  if (waiting) return null;
  return phase === "ready" ? (
    <LockGate covered={!launched}>
      <Navigator />
    </LockGate>
  ) : (
    <Navigator />
  );
}

function Navigator() {
  const { phase } = useSession();
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={phase === "ready"}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="task" options={{ presentation: "modal" }} />
        <Stack.Screen name="note" />
        <Stack.Screen name="share" />
        <Stack.Screen name="trash" />
        <Stack.Screen name="sync" />
        <Stack.Screen name="reconnect" />
      </Stack.Protected>
      <Stack.Protected guard={phase === "signedOut"}>
        <Stack.Screen name="login" />
      </Stack.Protected>
      <Stack.Screen name="privacy" />
    </Stack>
  );
}
