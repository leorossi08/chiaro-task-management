/** How long a dragged card waits at a side of the screen before the next column opens. */
export const OPEN_MS = 700;
/** The next one takes longer, so there is time to see the column that opened and stop there. */
export const OPEN_AGAIN_MS = 1200;
const SIDE = 44;
const PULL = 24;

/** How far to each side the finger has been during a drag. */
export interface Reach {
  left: number;
  right: number;
}

export const newReach = (): Reach => ({ left: Infinity, right: -Infinity });

/**
 * -1 or 1 while a dragged card asks for the column before or after. A card held near a side
 * and moved only up or down asks for nothing: the finger must have been pulled to that side.
 */
export function sideAsked(x: number, area: Reach, reach: Reach): -1 | 0 | 1 {
  reach.left = Math.min(reach.left, x);
  reach.right = Math.max(reach.right, x);
  if (x > area.right - SIDE && x - reach.left > PULL) return 1;
  if (x < area.left + SIDE && reach.right - x > PULL) return -1;
  return 0;
}
