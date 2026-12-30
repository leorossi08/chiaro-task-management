import type { Credentials, Vault } from "@/sync/access";

const KEY = "chiaro.session";

/** Only for the browser preview used in development, which has no vault. */
export const vault: Vault = {
  read: async () => JSON.parse(sessionStorage.getItem(KEY) ?? "null") as Credentials | null,
  write: async (credentials) => sessionStorage.setItem(KEY, JSON.stringify(credentials)),
  clear: async () => sessionStorage.removeItem(KEY),
};
