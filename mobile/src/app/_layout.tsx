import { useFonts } from "expo-font";
import { SplashScreen, Stack } from "expo-router";
import { setOptions as setSplashOptions } from "expo-splash-screen";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { session } from "@/currentSession";
import { AccountProvider, useAccountReady, useSession } from "@/features/account/AccountProvider";
import { RemindersProvider } from "@/features/reminders/Reminders";
import "@/i18n";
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
  if (!fontsReady && !fontsError) return null;
  return (
    <SafeAreaProvider>
      <AppTheme>
        <ToastProvider>
          <AccountProvider>
            <RemindersProvider>
              <Screens />
              <Launch />
            </RemindersProvider>
          </AccountProvider>
        </ToastProvider>
      </AppTheme>
    </SafeAreaProvider>
  );
}

function useWaiting() {
  const { phase } = useSession();
  const ready = useAccountReady();
  return phase === "loading" || (phase === "ready" && !ready);
}

/** Covers the screens while they load. */
function Launch() {
  const waiting = useWaiting();
  return <LaunchLogo ready={!waiting} />;
}

function Screens() {
  const { phase } = useSession();
  const waiting = useWaiting();

  if (waiting) return null;
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={phase === "ready"}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="task" options={{ presentation: "modal" }} />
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
