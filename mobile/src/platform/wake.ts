import { addNetworkStateListener } from "expo-network";
import { AppState } from "react-native";

/** Calls back when the app returns to the screen or the internet comes back. */
export function onWake(listener: () => void): () => void {
  const app = AppState.addEventListener("change", (state) => {
    if (state === "active") listener();
  });
  let connected: boolean | undefined;
  const network = addNetworkStateListener(({ isConnected }) => {
    if (isConnected && connected === false) listener();
    connected = isConnected;
  });
  return () => {
    app.remove();
    network.remove();
  };
}
