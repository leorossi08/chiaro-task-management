import {
  Ban,
  CloudRain,
  createLucideIcon,
  Orbit,
  Snowflake,
  Sparkles,
  Star,
  type LucideIcon,
} from "lucide-react";
import type { Scene } from "./scene";

// The icon the app uses (lucide "bubbles"), which this version of the site's set lacks.
const Bubbles = createLucideIcon("bubbles", [
  ["path", { d: "M7.001 15.085A1.5 1.5 0 0 1 9 16.5", key: "shine" }],
  ["circle", { cx: "18.5", cy: "8.5", r: "3.5", key: "right" }],
  ["circle", { cx: "7.5", cy: "16.5", r: "5.5", key: "bottom" }],
  ["circle", { cx: "7.5", cy: "4.5", r: "2.5", key: "top" }],
]);

const ICONS: Record<Scene, LucideIcon> = {
  none: Ban,
  snow: Snowflake,
  rain: CloudRain,
  asteroids: Orbit,
  stars: Star,
  fireflies: Sparkles,
  bubbles: Bubbles,
};

export function SceneIcon({ scene }: { scene: Scene }) {
  const Icon = ICONS[scene];
  return <Icon aria-hidden className="h-4 w-4 shrink-0" />;
}
