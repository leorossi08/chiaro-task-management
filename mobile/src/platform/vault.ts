import * as SecureStore from "expo-secure-store";
import type { Credentials, Vault } from "@/sync/access";

const KEY = "chiaro.session";

/** Encrypted by the phone (Keystore on Android, Keychain on iOS). */
export const vault: Vault = {
  async read() {
    // An unreadable vault, as after a system restore, only means signing in again.
    const saved = await SecureStore.getItemAsync(KEY).catch(() => null);
    return saved ? (JSON.parse(saved) as Credentials) : null;
  },
  write: (credentials) => SecureStore.setItemAsync(KEY, JSON.stringify(credentials)),
  clear: () => SecureStore.deleteItemAsync(KEY),
};
