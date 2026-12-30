/** The browser preview has no Share menu: /share?text=… stands for it. */
let text =
  typeof window === "undefined"
    ? ""
    : (new URLSearchParams(window.location.search).get("text") ?? "").trim();

export const sharedText = () => text;

export function clearSharedText() {
  text = "";
}
