import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { oneColumn } from "../tasks/oneColumn";

/** How far the finger goes before the gesture is read as sideways or as a scroll. */
const SLOP = 12;
/** A quarter of the page, or a quick flick (pixels by millisecond), turns it. */
const TURN_PART = 0.25;
const FLICK = 0.5;
const SLIDE_MS = 220;
/** The same as the hold that lifts a card: after it, the finger is dragging, not swiping. */
const HOLD_MS = 200;
const GAP = "2rem";

interface Swipe {
  dx: number;
  /** -1 for the page before, 1 for the one after, 0 to stay. */
  side: -1 | 0 | 1;
  /** After the release, the pages slide to their places. */
  released: boolean;
}

interface SwipeViewsProps<View extends string> {
  views: readonly View[];
  current: View;
  onChange: (view: View) => void;
  render: (view: View) => ReactNode;
}

/** On a phone, a swipe goes to the screen beside this one. */
export function SwipeViews<View extends string>(props: SwipeViewsProps<View>) {
  const { views, current, onChange, render } = props;
  const [swipe, setSwipe] = useState<Swipe | null>(null);
  const finger = useRef<{ id: number; x: number; y: number; at: number; card: boolean } | null>(
    null,
  );
  const sideways = useRef(false);
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const index = views.indexOf(current);
  const neighbour = swipe?.side ? views[index + swipe.side] : undefined;

  function down(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType !== "touch" || !event.isPrimary || swipe || !oneColumn()) return;
    const target = event.target as Element;
    // Swiping horizontally over the month grid turns months instead of switching tabs.
    if (target.closest("[data-month-grid]") !== null) return;
    sideways.current = false;
    finger.current = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      at: event.timeStamp,
      card: target.closest("[data-task-id]") !== null,
    };
  }

  function move(event: PointerEvent<HTMLDivElement>) {
    const start = finger.current;
    if (!start || event.pointerId !== start.id) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (!sideways.current) {
      if (Math.hypot(dx, dy) < SLOP) return;
      const held = start.card && event.timeStamp - start.at >= HOLD_MS;
      if (held || Math.abs(dx) < Math.abs(dy) * 1.5) {
        finger.current = null;
        return;
      }
      sideways.current = true;
      // The finger may leave the screen's edge, and the release must still arrive here.
      event.currentTarget.setPointerCapture?.(event.pointerId);
    }
    const side = dx < 0 ? 1 : -1;
    const open = views[index + side] !== undefined;
    setSwipe({ dx: open ? dx : 0, side: open ? side : 0, released: false });
  }

  function up(event: PointerEvent<HTMLDivElement>) {
    const start = finger.current;
    if (!start || event.pointerId !== start.id) return;
    finger.current = null;
    if (!sideways.current || !swipe) return;
    const width = event.currentTarget.offsetWidth;
    const dx = event.clientX - start.x;
    const quick = Math.abs(dx) / Math.max(1, event.timeStamp - start.at) > FLICK;
    const next =
      event.type === "pointerup" && (Math.abs(dx) > width * TURN_PART || quick)
        ? views[index + swipe.side]
        : undefined;
    setSwipe({ ...swipe, released: true, dx: next ? -swipe.side * (width + 32) : 0 });
    timer.current = window.setTimeout(() => {
      if (next) onChange(next);
      setSwipe(null);
    }, SLIDE_MS);
  }

  const transition = swipe?.released ? `transform ${SLIDE_MS}ms ease-out` : undefined;

  return (
    <div
      data-testid="calendar-swipe"
      className="relative flex min-w-0 flex-1 flex-col max-sm:touch-pan-y lg:min-h-0"
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
    >
      {/* At rest nothing is transformed: a dragged card is placed by the screen. */}
      <div
        key={current}
        className="flex flex-1 flex-col lg:min-h-0"
        style={swipe ? { transform: `translateX(${swipe.dx}px)`, transition } : undefined}
      >
        {render(current)}
      </div>
      {neighbour !== undefined ? (
        <div
          key={neighbour}
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 flex flex-col"
          style={{
            transform: `translateX(calc(${swipe!.side} * (100% + ${GAP}) + ${swipe!.dx}px))`,
            transition,
          }}
        >
          {render(neighbour)}
        </div>
      ) : null}
    </div>
  );
}
