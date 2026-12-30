import {
  BASE_AREA,
  BUBBLES,
  FIREFLIES,
  FIREFLY_COLORS,
  SHOOTING_ANGLE,
  SHOOTING_DISTANCE,
  SHOOTING_STARS,
  shooting,
  RAIN,
  RAIN_TILT,
  ROCK_MARGIN,
  ROCKS,
  scatter,
  SNOW,
  STARS,
  TWINKLES,
  twinkle,
  type Rock,
  type Scene,
} from "@web/shared/theme/scene";
import { useIsFocused } from "expo-router";
import { useEffect, useMemo } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useFrameCallback,
  useReducedMotion,
  useSharedValue,
  type SharedValue,
} from "react-native-reanimated";
import Svg, { Circle, Defs, LinearGradient, Path, Polygon, Rect, Stop } from "react-native-svg";
import { useColors, useScene, useTone } from "./theme";

/**
 * The animation behind a screen. Each layer is drawn once and only moved afterwards,
 * on the UI thread, which keeps it light on the battery.
 */
export function SceneBackground() {
  const { scene } = useScene();
  // Screens stay mounted behind the one in view: only that one draws.
  const focused = useIsFocused();
  return scene === "none" || !focused ? null : <Layers scene={scene} />;
}

interface Size {
  width: number;
  height: number;
  color: string;
}

type Time = SharedValue<number>;

/** In seconds, since the screen came into view. */
function useClock(): Time {
  const still = useReducedMotion();
  const time = useSharedValue(0);
  const clock = useFrameCallback((frame) => {
    time.set(frame.timeSinceFirstFrame / 1000);
  }, false);
  useEffect(() => clock.setActive(!still), [clock, still]);
  return time;
}

function Layers({ scene }: { scene: Exclude<Scene, "none"> }) {
  const { width, height } = useWindowDimensions();
  const { fg: color } = useColors();
  const time = useClock();
  const light = useTone().theme === "light";
  const size = { width, height, color };
  // Tablets get more, up to a point.
  const density = Math.min(2, Math.max(1, (width * height) / BASE_AREA));

  return (
    <View
      aria-hidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { overflow: "hidden" }]}
    >
      {scene === "snow"
        ? SNOW.map((layer, index) => (
            <Snow key={index} {...size} time={time} layer={layer} index={index} density={density} />
          ))
        : null}
      {scene === "rain"
        ? RAIN.map((layer, index) => (
            <Rain key={index} {...size} time={time} layer={layer} index={index} density={density} />
          ))
        : null}
      {scene === "stars" ? (
        <>
          {TWINKLES.map((_, group) => (
            <Stars key={group} {...size} time={time} group={group} light={light} />
          ))}
          {SHOOTING_STARS.map((star, index) => (
            <ShootingStar key={index} {...size} time={time} star={star} light={light} />
          ))}
        </>
      ) : null}
      {scene === "fireflies"
        ? [0, 1, 2, 3, 4, 5].map((group) => (
            <Fireflies key={group} {...size} time={time} group={group} light={light} />
          ))
        : null}
      {scene === "bubbles"
        ? BUBBLES.map((layer, index) => (
            <Bubbles key={index} {...size} time={time} layer={layer} index={index} density={density} />
          ))
        : null}
      {scene === "asteroids" ? (
        <>
          <Dust {...size} density={density} />
          {ROCKS.map((rock, index) => (
            <Asteroid key={index} {...size} time={time} rock={rock} />
          ))}
        </>
      ) : null}
    </View>
  );
}

interface LayerProps<T> extends Size {
  time: Time;
  layer: T;
  index: number;
  density: number;
}

const usePlaces = (count: number, seed: number) =>
  useMemo(() => scatter(Math.round(count), seed), [count, seed]);

/** The layer is drawn twice, one above the other, so the fall never shows a seam. */
function Snow({ time, layer, index, density, width, height, color }: LayerProps<(typeof SNOW)[number]>) {
  const flakes = usePlaces(layer.count * density, index + 1);
  const { seconds, sway } = layer;
  const style = useAnimatedStyle(() => ({
    transform: [
      { translateY: ((time.get() / seconds) % 1) * height },
      { translateX: Math.sin(time.get() * 0.5 + index * 2) * sway },
    ],
  }));
  return (
    <Animated.View style={[{ position: "absolute", top: -height }, style]}>
      <Svg width={width} height={height * 2} opacity={layer.opacity}>
        {[0, height].flatMap((offset) =>
          flakes.map((flake, i) => (
            <Circle
              key={`${offset}-${i}`}
              cx={flake.x * width}
              cy={flake.y * height + offset}
              r={layer.radius}
              fill={color}
            />
          )),
        )}
      </Svg>
    </Animated.View>
  );
}

/** The same, tilted as a whole for the wind. It is drawn past the edges to cover the corners. */
function Rain({ time, layer, index, density, width, height, color }: LayerProps<(typeof RAIN)[number]>) {
  const drops = usePlaces(layer.count * density * 1.5, index + 1);
  const wide = width * 1.6;
  const tall = height * 1.2;
  const { seconds } = layer;
  const style = useAnimatedStyle(() => ({
    transform: [{ translateY: ((time.get() / seconds) % 1) * tall }],
  }));
  const path = [0, tall]
    .flatMap((offset) =>
      drops.map((drop) => `M${drop.x * wide} ${drop.y * tall + offset}v${layer.length}`),
    )
    .join("");
  return (
    <View
      style={{
        position: "absolute",
        left: -(wide - width) / 2,
        top: -(tall - height) / 2,
        width: wide,
        height: tall,
        transform: [{ rotate: `${RAIN_TILT}deg` }],
      }}
    >
      <Animated.View style={[{ position: "absolute", top: -tall }, style]}>
        <Svg width={wide} height={tall * 2} opacity={layer.opacity}>
          <Path d={path} stroke={color} strokeWidth={layer.width} />
        </Svg>
      </Animated.View>
    </View>
  );
}

interface PartProps extends Size {
  time: Time;
  light: boolean;
}

/** The stars of one twinkle beat. */
function Stars({ time, group, light, width, height, color }: PartProps & { group: number }) {
  const strength = light ? 0.55 : 1;
  const style = useAnimatedStyle(() => ({ opacity: twinkle(time.get(), group) * strength }));
  return (
    <Animated.View style={[StyleSheet.absoluteFill, style]}>
      <Svg width={width} height={height}>
        {STARS.filter((star) => star.group === group).flatMap((star, i) =>
          [
            [5, 0.06],
            [2.5, 0.12],
            [0, 1],
          ].map(([grow, part]) => (
            <Circle
              key={`${i}-${grow}`}
              cx={star.x * width}
              cy={star.y * height}
              r={star.radius + grow!}
              fill={color}
              opacity={star.opacity * part!}
            />
          )),
        )}
      </Svg>
    </Animated.View>
  );
}

function ShootingStar(props: PartProps & { star: (typeof SHOOTING_STARS)[number] }) {
  const { time, star, light, width, height, color } = props;
  const { x, y, length, seconds, delay } = star;
  const strength = light ? 1.6 : 2;
  const style = useAnimatedStyle(() => {
    const { progress, opacity } = shooting(time.get(), seconds, delay);
    return {
      opacity: opacity * strength,
      // Turned first, so the move follows the trail.
      transform: [{ rotate: `${SHOOTING_ANGLE}deg` }, { translateX: -SHOOTING_DISTANCE * progress }],
    };
  });
  const id = `trail-${length}`;
  return (
    <Animated.View
      style={[{ position: "absolute", left: x * width, top: y * height, width: length, height: 1 }, style]}
    >
      <Svg width={length} height={1}>
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor={color} stopOpacity={1} />
            <Stop offset="1" stopColor={color} stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Rect width={length} height={1} fill={`url(#${id})`} />
      </Svg>
    </Animated.View>
  );
}

function Fireflies({ time, group, light, width, height }: PartProps & { group: number }) {
  const glow = FIREFLY_COLORS[light ? "light" : "dark"];
  const style = useAnimatedStyle(() => {
    const now = time.get();
    return {
      opacity: 0.55 + 0.45 * Math.sin(now * 1.3 + group * 1.7),
      transform: [
        { translateX: Math.sin(now * 0.23 + group) * 26 },
        { translateY: Math.cos(now * 0.31 + group * 2) * 20 },
      ],
    };
  });
  return (
    <Animated.View style={[StyleSheet.absoluteFill, style]}>
      <Svg width={width} height={height}>
        {FIREFLIES.filter((fly) => fly.group === group).flatMap((fly, i) =>
          [
            [6, 0.08],
            [3, 0.16],
            [0, 0.9],
          ].map(([grow, part]) => (
            <Circle
              key={`${i}-${grow}`}
              cx={fly.x * width}
              cy={fly.y * height}
              r={fly.radius + grow!}
              fill={glow}
              opacity={part}
            />
          )),
        )}
      </Svg>
    </Animated.View>
  );
}

/** Like the snow, going up and drawn as outlines. */
function Bubbles({ time, layer, index, density, width, height, color }: LayerProps<(typeof BUBBLES)[number]>) {
  const bubbles = usePlaces(layer.count * density, index + 1);
  const { seconds, sway } = layer;
  const style = useAnimatedStyle(() => ({
    transform: [
      { translateY: -((time.get() / seconds) % 1) * height },
      { translateX: Math.sin(time.get() * 0.5 + index * 2) * sway },
    ],
  }));
  return (
    <Animated.View style={[{ position: "absolute", top: 0 }, style]}>
      <Svg width={width} height={height * 2} opacity={layer.opacity}>
        {[0, height].flatMap((offset) =>
          bubbles.map((bubble, i) => (
            <Circle
              key={`${offset}-${i}`}
              cx={bubble.x * width}
              cy={bubble.y * height + offset}
              r={layer.radius}
              fill="none"
              stroke={color}
            />
          )),
        )}
      </Svg>
    </Animated.View>
  );
}

function Dust({ density, width, height, color }: Size & { density: number }) {
  const specks = usePlaces(30 * density, 11);
  return (
    <Svg width={width} height={height} opacity={0.25}>
      {specks.map((speck, i) => (
        <Circle key={i} cx={speck.x * width} cy={speck.y * height} r={0.7} fill={color} />
      ))}
    </Svg>
  );
}

function Asteroid({ time, rock, width, height, color }: Size & { time: Time; rock: Rock }) {
  const { x, y, vx, vy, spin } = rock;
  const half = ROCK_MARGIN;
  const style = useAnimatedStyle(() => {
    const across = width + ROCK_MARGIN * 2;
    const down = height + ROCK_MARGIN * 2;
    const now = time.get();
    return {
      transform: [
        { translateX: ((((x * width + vx * now) % across) + across) % across) - ROCK_MARGIN - half },
        { translateY: ((((y * height + vy * now) % down) + down) % down) - ROCK_MARGIN - half },
        { rotate: `${spin * now}rad` },
      ],
    };
  });
  return (
    <Animated.View style={[{ position: "absolute", left: 0, top: 0 }, style]}>
      <Svg width={half * 2} height={half * 2} opacity={rock.opacity}>
        <Polygon
          points={rock.points.map((point) => `${point.x + half},${point.y + half}`).join(" ")}
          fill="none"
          stroke={color}
          strokeWidth={1.2}
          strokeLinejoin="round"
        />
      </Svg>
    </Animated.View>
  );
}
