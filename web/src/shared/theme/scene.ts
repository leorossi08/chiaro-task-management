/**
 * The animated backgrounds. The site draws them on a canvas and the app with SVG,
 * so only the choices and the shapes live here: no DOM and no React Native.
 */
export const SCENES = ["none", "snow", "rain", "asteroids", "stars"] as const;
export type Scene = (typeof SCENES)[number];

export const isScene = (value: unknown): value is Scene => SCENES.includes(value as Scene);

/** The area the counts below were chosen for: a phone screen. */
export const BASE_AREA = 390 * 800;

/** How many seconds a layer takes to fall the whole height, and how it looks. */
export const SNOW = [
  { count: 40, seconds: 34, radius: 1, opacity: 0.22, sway: 10 },
  { count: 26, seconds: 23, radius: 1.6, opacity: 0.32, sway: 16 },
  { count: 12, seconds: 16, radius: 2.4, opacity: 0.42, sway: 22 },
] as const;

export const RAIN = [
  { count: 46, seconds: 1.7, length: 12, width: 1, opacity: 0.18 },
  { count: 24, seconds: 1.15, length: 20, width: 1, opacity: 0.3 },
] as const;
/** Degrees from vertical. */
export const RAIN_TILT = 12;

/** Each group twinkles on its own beat. */
export const STARS = [
  { count: 46, seconds: 7, radius: 0.8, opacity: 0.45 },
  { count: 24, seconds: 5, radius: 1.2, opacity: 0.6 },
  { count: 9, seconds: 9, radius: 1.8, opacity: 0.75 },
] as const;

/** A small seeded generator, so a background looks the same every time it is drawn. */
function random(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 48271) % 2147483647;
    return state / 2147483647;
  };
}

/** Places between 0 and 1 in each direction. */
export function scatter(count: number, seed: number): { x: number; y: number; z: number }[] {
  const next = random(seed * 7919 + 1);
  // The first values of a small seed are all close to zero.
  for (let i = 0; i < 4; i += 1) next();
  return Array.from({ length: count }, () => ({ x: next(), y: next(), z: next() }));
}

export interface Rock {
  /** Where it starts, between 0 and 1. */
  x: number;
  y: number;
  radius: number;
  /** Pixels per second. */
  vx: number;
  vy: number;
  /** Radians per second. */
  spin: number;
  opacity: number;
  /** The outline, around the centre. */
  points: { x: number; y: number }[];
}

const SIZES = [30, 15, 10, 21, 8, 13, 7, 17, 9];

export const ROCKS: Rock[] = SIZES.map((radius, index) => {
  const next = random(index * 104729 + 33);
  for (let i = 0; i < 4; i += 1) next();
  const corners = 9;
  return {
    x: (index * 0.37 + next() * 0.2) % 1,
    y: (index * 0.23 + next() * 0.15) % 1,
    radius,
    vx: (5 + next() * 9) * (index % 3 === 2 ? -1 : 1),
    vy: 3 + next() * 7,
    spin: (0.05 + next() * 0.12) * (index % 2 ? -1 : 1),
    opacity: 0.36 + next() * 0.22,
    points: Array.from({ length: corners }, (_, corner) => {
      const angle = (corner / corners) * Math.PI * 2;
      const reach = radius * (0.72 + next() * 0.4);
      return { x: Math.cos(angle) * reach, y: Math.sin(angle) * reach };
    }),
  };
});

/** Room beyond the edges, so a rock leaves the screen before it comes back. */
export const ROCK_MARGIN = 40;
