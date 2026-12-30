import {
  BASE_AREA,
  RAIN,
  RAIN_TILT,
  ROCK_MARGIN,
  ROCKS,
  scatter,
  SNOW,
  STARS,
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
import Svg, { Circle, Path, Polygon } from "react-native-svg";
import { useColors, useScene } from "./theme";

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
      {scene === "stars"
        ? STARS.map((layer, index) => (
            <Stars key={index} {...size} time={time} layer={layer} index={index} density={density} />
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

function Stars({ time, layer, index, density, width, height, color }: LayerProps<(typeof STARS)[number]>) {
  const stars = usePlaces(layer.count * density, index + 1);
  const { seconds, opacity } = layer;
  const style = useAnimatedStyle(() => ({
    opacity: opacity * (0.7 + 0.3 * Math.sin((time.get() / seconds) * Math.PI * 2 + index * 2)),
  }));
  return (
    <Animated.View style={[StyleSheet.absoluteFill, style]}>
      <Svg width={width} height={height}>
        {stars.map((star, i) => (
          <Circle key={i} cx={star.x * width} cy={star.y * height} r={layer.radius} fill={color} />
        ))}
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
