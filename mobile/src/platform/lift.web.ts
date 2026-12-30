/** Android takes the touch from the card. The browser would take the release for a click on it. */
export function onLift() {
  const stop = (event: Event) => event.stopPropagation();
  window.addEventListener("click", stop, true);
  const release = () => setTimeout(() => window.removeEventListener("click", stop, true));
  window.addEventListener("pointerup", release, { once: true });
}
