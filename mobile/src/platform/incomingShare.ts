import { clearSharedPayloads, getSharedPayloads } from "expo-sharing";

/**
 * The text or link another app shared, until it is cleared. Read raw on purpose: the library
 * can also visit the link to learn more about it, and the app never does that.
 */
export function sharedText(): string {
  return getSharedPayloads()
    .filter(({ shareType }) => shareType === "text" || shareType === "url")
    .map(({ value }) => value)
    .join("\n")
    .trim();
}

export const clearSharedText = () => clearSharedPayloads();
