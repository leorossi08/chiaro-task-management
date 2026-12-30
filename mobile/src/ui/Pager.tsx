import { useEffect, useMemo, useState, type ReactNode } from "react";
import { View } from "react-native";
import { GestureDetector, usePanGesture, type PanGestureConfig } from "react-native-gesture-handler";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

/** How far the finger goes sideways before the page follows, and up or down before it gives up. */
const START_X = 24;
const GIVE_UP_Y = 16;
/** A quarter of the page, or a quick flick, turns it. */
const TURN_PART = 0.25;
const FLICK = 500;
const SLIDE = { duration: 220 };

interface PagerProps {
  index: number;
  onIndex: (index: number) => void;
  /** Where the pages are, counted in pages: 1.5 is halfway between the second and the third. */
  position: SharedValue<number>;
  pages: { key: string; content: ReactNode }[];
}

/** Pages side by side, turned by swiping. All stay mounted, so each one keeps what it showed. */
export function Pager({ index, onIndex, position, pages }: PagerProps) {
  const [width, setWidth] = useState(0);
  const start = useSharedValue(index);
  const last = pages.length - 1;

  useEffect(() => {
    position.set(withTiming(index, SLIDE));
  }, [index, position]);

  const config = useMemo<PanGestureConfig>(
    () => ({
      maxPointers: 1,
      activeOffsetX: [-START_X, START_X],
      failOffsetY: [-GIVE_UP_Y, GIVE_UP_Y],
      onActivate: () => {
        "worklet";
        start.value = index;
      },
      onUpdate: (event) => {
        "worklet";
        if (!width) return;
        position.value = Math.max(0, Math.min(last, start.value - event.translationX / width));
      },
      onDeactivate: (event) => {
        "worklet";
        const far = Math.abs(event.translationX) > width * TURN_PART;
        const flick = Math.abs(event.velocityX) > FLICK;
        const by = !event.canceled && (far || flick) ? (event.translationX < 0 ? 1 : -1) : 0;
        const next = Math.max(0, Math.min(last, start.value + by));
        position.value = withTiming(next, SLIDE);
        if (next !== start.value) scheduleOnRN(onIndex, next);
      },
    }),
    [index, last, onIndex, position, start, width],
  );
  const gesture = usePanGesture(config);

  return (
    <GestureDetector gesture={gesture} touchAction="pan-y">
      <View
        collapsable={false}
        style={{ flex: 1, overflow: "hidden" }}
        onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      >
        {pages.map((page, at) => (
          <Page key={page.key} at={at} width={width} position={position} shown={at === index}>
            {page.content}
          </Page>
        ))}
      </View>
    </GestureDetector>
  );
}

function Page(props: {
  at: number;
  width: number;
  position: SharedValue<number>;
  shown: boolean;
  children: ReactNode;
}) {
  const { at, width, position, shown, children } = props;
  // In place, a page has no offset at all: a drag inside it measures the screen.
  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: (at - position.value) * width }],
    // Before the first layout there is no width to set the other pages aside.
    opacity: width || at === position.value ? 1 : 0,
  }));
  return (
    <Animated.View
      pointerEvents={shown ? "auto" : "none"}
      aria-hidden={!shown}
      importantForAccessibility={shown ? "auto" : "no-hide-descendants"}
      style={[{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0 }, style]}
    >
      {children}
    </Animated.View>
  );
}
