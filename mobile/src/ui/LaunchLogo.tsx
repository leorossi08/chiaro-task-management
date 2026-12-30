import { SplashScreen } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  interpolateColor,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { FONTS } from "./Text";
import { useColors } from "./theme";

/** The size of the name. Every other measure follows web/src/shared/ui/Logo.tsx. */
const SIZE = 64;
const BAR = { width: SIZE * 0.22, height: SIZE * 0.95, radius: SIZE * 0.05 };
const STEP = BAR.width + SIZE * 0.13;
const MARK_WIDTH = STEP * 2 + BAR.width;
const NAME_TOP = BAR.height + SIZE * 0.35;
const HEIGHT = NAME_TOP + SIZE;
/** The bars are drawn large, in the middle of the screen, and then make room for the name. */
const ZOOM = 1.9;
const ZOOM_OFFSET = (HEIGHT / 2 - BAR.height / 2) * ZOOM;

/** In milliseconds, from the first frame. */
const CARD = { start: 0, length: 160 };
const BARS = [120, 460, 800];
const BAR_LENGTH = 240;
const SLIDES = [290, 630];
const SLIDE_LENGTH = 220;
const CAMERA = { start: 960, length: 420 };
const NAME = { start: 1160, stagger: 40, length: 380 };
const LENGTH = 2050;
const FADE = 200;

function progress(time: number, start: number, length: number) {
  "worklet";
  return Math.min(1, Math.max(0, (time - start) / length));
}

function ease(value: number) {
  "worklet";
  return value < 0.5 ? 4 * value ** 3 : 1 - (-2 * value + 2) ** 3 / 2;
}

type Time = SharedValue<number>;

/** A card crosses the three columns, leaving the bars behind it, and then the name shows up. */
export function LaunchLogo({ ready }: { ready: boolean }) {
  const colors = useColors();
  const reducedMotion = useReducedMotion();
  const [played, setPlayed] = useState(reducedMotion);
  const [gone, setGone] = useState(false);
  const time = useSharedValue(reducedMotion ? LENGTH : 0);
  const opacity = useSharedValue(1);

  useEffect(() => {
    // The phone's own splash is an empty screen (assets/splash-empty.png), so the logo starts clean.
    SplashScreen.hide();
    time.set(
      withTiming(LENGTH, { duration: LENGTH, easing: Easing.linear }, (finished) => {
        if (finished) scheduleOnRN(setPlayed, true);
      }),
    );
  }, [time]);

  useEffect(() => {
    if (!played || !ready) return;
    opacity.set(withTiming(0, { duration: FADE }, () => scheduleOnRN(setGone, true)));
  }, [played, ready, opacity]);

  const fade = useAnimatedStyle(() => ({ opacity: opacity.get() }));
  const camera = useAnimatedStyle(() => {
    const away = 1 - ease(progress(time.get(), CAMERA.start, CAMERA.length));
    return { transform: [{ translateY: ZOOM_OFFSET * away }, { scale: 1 + (ZOOM - 1) * away }] };
  });

  if (gone) return null;
  const tones = [colors.logo1, colors.logo2, colors.fg];
  return (
    <Animated.View
      aria-hidden
      importantForAccessibility="no-hide-descendants"
      style={[StyleSheet.absoluteFill, styles.screen, { backgroundColor: colors.bg }, fade]}
    >
      <Animated.View style={[styles.logo, camera]}>
        {SLIDES.map((start, index) => (
          <Slide key={start} time={time} start={start} index={index} tones={tones} />
        ))}
        {BARS.map((start, index) => (
          <Bar key={start} time={time} start={start} index={index} color={tones[index]!} />
        ))}
        <View style={styles.name}>
          {[..."chiaro"].map((letter, index) => (
            <Letter key={letter} time={time} letter={letter} index={index} tones={tones} />
          ))}
        </View>
      </Animated.View>
      {/* Nobody has to wait for the logo. */}
      <Pressable style={StyleSheet.absoluteFill} onPress={() => setPlayed(true)} />
    </Animated.View>
  );
}

/** Grows from the card that has just arrived: down, up and down again. */
function Bar(props: { time: Time; start: number; index: number; color: string }) {
  const { time, start, index, color } = props;
  const style = useAnimatedStyle(() => {
    const now = time.get();
    const height =
      BAR.width + (BAR.height - BAR.width) * ease(progress(now, start, BAR_LENGTH));
    if (index > 0) return { height, opacity: now < start ? 0 : 1, transform: [] };
    const shown = 1 - (1 - progress(now, CARD.start, CARD.length)) ** 4;
    return { height, opacity: shown, transform: [{ scale: shown }] };
  });
  return (
    <Animated.View
      style={[
        styles.piece,
        { left: STEP * index, backgroundColor: color },
        index === 1 ? { bottom: HEIGHT - BAR.height } : { top: 0 },
        style,
      ]}
    />
  );
}

/** The card on its way to the next column, stretched, taking the tone of where it goes. */
function Slide(props: { time: Time; start: number; index: number; tones: string[] }) {
  const { time, start, index, tones } = props;
  const from = tones[index]!;
  const to = tones[index + 1]!;
  const style = useAnimatedStyle(() => {
    const moved = progress(time.get(), start, SLIDE_LENGTH);
    const front = STEP * ease(Math.min(1, moved / 0.72));
    const back = STEP * ease(Math.max(0, (moved - 0.28) / 0.72));
    return {
      opacity: moved > 0 && moved < 1 ? 1 : 0,
      left: STEP * index + back,
      width: BAR.width + front - back,
      backgroundColor: interpolateColor(ease(moved), [0, 1], [from, to]),
    };
  });
  return (
    <Animated.View
      style={[
        styles.piece,
        { height: BAR.width, top: index === 0 ? BAR.height - BAR.width : 0 },
        style,
      ]}
    />
  );
}

/** Each letter rises going through the tones of the three bars. */
function Letter(props: { time: Time; letter: string; index: number; tones: string[] }) {
  const { time, letter, index, tones } = props;
  const style = useAnimatedStyle(() => {
    const shown = progress(time.get(), NAME.start + NAME.stagger * index, NAME.length);
    return {
      opacity: Math.min(1, shown * 5),
      color: interpolateColor(shown, [0, 0.45, 0.9], tones),
      transform: [{ translateY: SIZE * 0.32 * (1 - shown) ** 4 }],
    };
  });
  return (
    <Animated.Text allowFontScaling={false} style={[styles.letter, style]}>
      {letter}
    </Animated.Text>
  );
}

const styles = StyleSheet.create({
  screen: { alignItems: "center", justifyContent: "center" },
  logo: { width: MARK_WIDTH, height: HEIGHT },
  piece: { position: "absolute", width: BAR.width, borderRadius: BAR.radius },
  name: {
    position: "absolute",
    // The line is taller than the name, so that no phone cuts the letters.
    top: NAME_TOP - SIZE * 0.1,
    left: -SIZE * 2,
    right: -SIZE * 2,
    flexDirection: "row",
    justifyContent: "center",
  },
  letter: {
    fontFamily: FONTS.medium,
    fontSize: SIZE,
    lineHeight: SIZE * 1.2,
    includeFontPadding: false,
    marginRight: -SIZE * 0.025,
  },
});
