import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { View, type HostInstance, type StyleProp, type ViewStyle } from "react-native";
import {
  GestureDetector,
  GestureStateManager,
  usePanGesture,
  type PanGestureConfig,
} from "react-native-gesture-handler";
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { onLift } from "@/platform/lift";
import { Text } from "./Text";
import { useColors } from "./theme";

/** Shorter than Android's own long press, and long enough for a scroll to win. */
const HOLD_MS = 350;
/** Below this, the finger only held the card. */
const SLOP = 8;
const LABEL = { width: 232, height: 60, above: 28 };
/** The label shows up, and after the release goes to the place of the card. */
const SHOW_MS = 120;
const LAND_MS = 200;

export interface Point {
  x: number;
  y: number;
}

export type Box = Point & { width: number; height: number };

/** Where a `DragSpot` is now, in the same coordinates as the finger. "area" is the whole area. */
export type BoxOf = (name: string) => Box | undefined;

export const contains = (box: Box | undefined, { x, y }: Point) =>
  box !== undefined && x >= box.x && x < box.x + box.width && y >= box.y && y < box.y + box.height;

interface Label {
  title: string;
  place: string;
}

export interface DragHandlers<Target> {
  /** Written above the finger: the card, and where it will land. */
  label: (id: string) => Label;
  onStart?: (id: string) => void;
  /** Runs at each frame, also with the finger still, and answers where a release would land. */
  onFrame: (id: string, finger: Point, boxOf: BoxOf) => Target | null;
  /**
   * The target is null after a cancelled drag or a release out of place. The answer is where the
   * card lands, when that is on the screen.
   */
  onEnd: (id: string, target: Target | null, boxOf: BoxOf) => Box | undefined | void;
}

interface DragAreaProps<Target> {
  /** Without it nothing can be dragged. */
  drag: DragHandlers<Target> | null;
  /** A card held and released in the same place. */
  onHold: (id: string) => void;
  children: ReactNode;
}

interface Drag {
  id: string;
  start: Point;
  finger: Point;
  moved: boolean;
  frame: number;
}

interface Lifted {
  id: string;
  areaWidth: number;
  /** After the release, the label stops following the drag. */
  released?: Label;
}

type Spots = Map<string, HostInstance>;
const SpotsContext = createContext<Spots | null>(null);

const cardSpot = (id: string) => `card:${id}`;

/** A place the drag can find. Lists drop far rows, so places are measured only when needed. */
export function DragSpot(props: {
  name: string;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  const { name, style, children } = props;
  const spots = useContext(SpotsContext);
  const attach = useCallback(
    (view: HostInstance | null) => {
      if (!view || !spots) return;
      spots.set(name, view);
      return () => {
        if (spots.get(name) === view) spots.delete(name);
      };
    },
    [name, spots],
  );
  return (
    <View ref={attach} collapsable={false} style={style}>
      {children}
    </View>
  );
}

/** What can be held and dragged. */
export function DragCard(props: { id: string; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  return (
    <DragSpot name={cardSpot(props.id)} style={props.style}>
      {props.children}
    </DragSpot>
  );
}

/**
 * Hold a card, then drag it. The gesture belongs to the area and not to the card, so it goes on
 * when a list that scrolls meanwhile lets go of the card's row.
 */
export function DragArea<Target>({ drag, onHold, children }: DragAreaProps<Target>) {
  const [spots] = useState<Spots>(() => new Map());
  const [lifted, setLifted] = useState<Lifted | null>(null);
  const current = useRef<Drag | null>(null);
  const latest = useRef({ drag, onHold });
  useEffect(() => {
    latest.current = { drag, onHold };
  });
  useEffect(() => () => cancelAnimationFrame(current.current?.frame ?? 0), []);

  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const shown = useSharedValue(0);

  const boxOf = useCallback<BoxOf>(
    (name) => {
      const box = spots.get(name)?.getBoundingClientRect();
      // Out of the screen, a place has no size.
      if (!box?.height) return undefined;
      return { x: box.x, y: box.y, width: box.width, height: box.height };
    },
    [spots],
  );
  const toScreen = useCallback(
    (px: number, py: number): Point => {
      const area = boxOf("area");
      return { x: px + (area?.x ?? 0), y: py + (area?.y ?? 0) };
    },
    [boxOf],
  );
  const cardAt = useCallback(
    (finger: Point) => {
      // A list may share the area with other things, and its cards go on behind them.
      if (spots.has("list") && !contains(boxOf("list"), finger)) return null;
      const prefix = cardSpot("");
      for (const name of spots.keys()) {
        if (name.startsWith(prefix) && contains(boxOf(name), finger)) {
          return name.slice(prefix.length);
        }
      }
      return null;
    },
    [spots, boxOf],
  );

  /** Out of the cards, a slow press belongs to what is under the finger. */
  const begin = useCallback(
    (tag: number, px: number, py: number) => {
      if (cardAt(toScreen(px, py)) === null) GestureStateManager.fail(tag);
    },
    [cardAt, toScreen],
  );

  const lift = useCallback(
    (px: number, py: number) => {
      const finger = toScreen(px, py);
      const id = cardAt(finger);
      if (id === null) return;
      onLift();
      setLifted({ id, areaWidth: boxOf("area")?.width ?? 0 });
      shown.set(withTiming(1, { duration: SHOW_MS }));
      const now: Drag = {
        id,
        finger,
        start: finger,
        moved: false,
        frame: 0,
      };
      current.current = now;
      const tick = () => {
        if (current.current !== now) return;
        if (now.moved) latest.current.drag?.onFrame(id, now.finger, boxOf);
        now.frame = requestAnimationFrame(tick);
      };
      tick();
    },
    [boxOf, cardAt, toScreen, shown],
  );

  const follow = useCallback(
    (px: number, py: number) => {
      const now = current.current;
      if (!now) return;
      now.finger = toScreen(px, py);
      const { start, finger } = now;
      if (now.moved || Math.hypot(finger.x - start.x, finger.y - start.y) < SLOP) return;
      now.moved = true;
      latest.current.drag?.onStart?.(now.id);
    },
    [toScreen],
  );

  const release = useCallback(
    (canceled: boolean) => {
      const now = current.current;
      if (!now) return;
      cancelAnimationFrame(now.frame);
      current.current = null;
      const { drag: handlers, onHold: held } = latest.current;
      const released = handlers?.label(now.id);
      setLifted((last) => last && { ...last, released });
      if (now.moved) {
        const target = handlers?.onFrame(now.id, now.finger, boxOf) ?? null;
        const box = handlers?.onEnd(now.id, canceled ? null : target, boxOf);
        const area = boxOf("area");
        if (box && area) {
          const timing = { duration: LAND_MS };
          x.set(withTiming(box.x - area.x + box.width / 2, timing));
          y.set(withTiming(box.y - area.y + LABEL.height + LABEL.above, timing));
        }
      } else if (!canceled) held(now.id);
      shown.set(
        withTiming(0, { duration: LAND_MS }, (finished) => {
          "worklet";
          if (finished) scheduleOnRN(setLifted, null);
        }),
      );
    },
    [boxOf, shown, x, y],
  );

  const enabled = drag !== null;
  // A new configuration in the middle of a drag would cancel it.
  const config = useMemo<PanGestureConfig>(
    () => ({
      enabled,
      activateAfterLongPress: HOLD_MS,
      maxPointers: 1,
      onBegin: (event) => {
        "worklet";
        scheduleOnRN(begin, event.handlerTag, event.x, event.y);
      },
      onActivate: (event) => {
        "worklet";
        x.value = event.x;
        y.value = event.y;
        scheduleOnRN(lift, event.x, event.y);
      },
      onUpdate: (event) => {
        "worklet";
        x.value = event.x;
        y.value = event.y;
        scheduleOnRN(follow, event.x, event.y);
      },
      onDeactivate: (event) => {
        "worklet";
        scheduleOnRN(release, event.canceled);
      },
    }),
    [enabled, begin, lift, follow, release, x, y],
  );
  const gesture = usePanGesture(config);

  const colors = useColors();
  const areaWidth = lifted?.areaWidth ?? 0;
  const labelStyle = useAnimatedStyle(() => ({
    opacity: shown.value,
    transform: [
      {
        translateX: Math.max(8, Math.min(areaWidth - LABEL.width - 8, x.value - LABEL.width / 2)),
      },
      { translateY: y.value - LABEL.height - LABEL.above },
    ],
  }));

  const label = lifted && (lifted.released ?? drag?.label(lifted.id));
  return (
    <SpotsContext.Provider value={spots}>
      <GestureDetector gesture={gesture} touchAction="pan-y">
        <DragSpot name="area" style={{ flex: 1 }}>
          {children}
          {label ? (
            <Animated.View
              pointerEvents="none"
              aria-hidden
              importantForAccessibility="no-hide-descendants"
              style={[
                {
                  position: "absolute",
                  left: 0,
                  top: 0,
                  width: LABEL.width,
                  height: LABEL.height,
                  zIndex: 1,
                  elevation: 8,
                  justifyContent: "center",
                  gap: 2,
                  paddingHorizontal: 14,
                  borderWidth: 1,
                  borderRadius: 8,
                  borderColor: colors.fg,
                  backgroundColor: colors.surface,
                },
                labelStyle,
              ]}
            >
              <Text size={14} font="medium" numberOfLines={1}>
                {label.title}
              </Text>
              <Text size={12.5} font="mono" color="muted" numberOfLines={1}>
                {label.place}
              </Text>
            </Animated.View>
          ) : null}
        </DragSpot>
      </GestureDetector>
    </SpotsContext.Provider>
  );
}
