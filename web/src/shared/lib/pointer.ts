/** On a touch screen, focusing a field opens the keyboard over the form. */
export function isTouchPrimary(): boolean {
  return window.matchMedia?.("(pointer: coarse)").matches ?? false;
}
