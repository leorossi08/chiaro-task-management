import { useEffect, useRef, useState } from "react";
import { newReach, OPEN_AGAIN_MS, OPEN_MS, sideAsked } from "../../shared/lib/columnTurn";
import { COLUMNS, type TaskStatus } from "./types";

interface ColumnTurnOptions {
  /** A card is being dragged where only one column fits on the screen. */
  dragging: boolean;
  shown: TaskStatus;
  onOpen: (status: TaskStatus) => void;
}

export interface Opening {
  status: TaskStatus;
  side: "left" | "right";
  /** In milliseconds. */
  wait: number;
}

/** A card held at a side of the screen opens the column of that side, and then the next one. */
export function useColumnTurn({ dragging, shown, onOpen }: ColumnTurnOptions): Opening | null {
  const [opening, setOpening] = useState<Opening | null>(null);
  const latest = useRef({ shown, onOpen });
  useEffect(() => {
    latest.current = { shown, onOpen };
  });

  useEffect(() => {
    if (!dragging) return;
    const reach = newReach();
    let side = 0;
    let since = 0;
    let wait = OPEN_MS;
    const next = (by: number) =>
      COLUMNS[COLUMNS.findIndex(({ status }) => status === latest.current.shown) + by]?.status;
    const show = () => {
      const status = side === 0 ? undefined : next(side);
      setOpening((current) => {
        if (current?.status === status) return current;
        return status ? { status, side: side > 0 ? "right" : "left", wait } : null;
      });
    };
    const follow = (x: number) => {
      const asked = sideAsked(x, { left: 0, right: window.innerWidth }, reach);
      if (asked === side) return;
      side = asked;
      since = Date.now();
      wait = OPEN_MS;
      show();
    };
    const onTouch = (event: TouchEvent) => event.touches[0] && follow(event.touches[0].clientX);
    const onMouse = (event: MouseEvent) => follow(event.clientX);
    // The finger stands still while it waits, so there are no events to count the time with.
    const timer = setInterval(() => {
      const status = side === 0 ? undefined : next(side);
      if (!status || Date.now() - since < wait) return show();
      since = Date.now();
      wait = OPEN_AGAIN_MS;
      latest.current.onOpen(status);
    }, 50);
    window.addEventListener("touchmove", onTouch, { passive: true });
    window.addEventListener("mousemove", onMouse);
    return () => {
      clearInterval(timer);
      window.removeEventListener("touchmove", onTouch);
      window.removeEventListener("mousemove", onMouse);
      setOpening(null);
    };
  }, [dragging]);

  return opening;
}
