import type { Scene } from "@web/shared/theme/scene";
import type { LucideIcon } from "lucide-react-native";
import Ban from "lucide-react-native/icons/ban";
import Bubbles from "lucide-react-native/icons/bubbles";
import CloudRain from "lucide-react-native/icons/cloud-rain";
import Orbit from "lucide-react-native/icons/orbit";
import Snowflake from "lucide-react-native/icons/snowflake";
import Sparkles from "lucide-react-native/icons/sparkles";
import Star from "lucide-react-native/icons/star";
import { useColors } from "./theme";

const ICONS: Record<Scene, LucideIcon> = {
  none: Ban,
  snow: Snowflake,
  rain: CloudRain,
  asteroids: Orbit,
  stars: Star,
  fireflies: Sparkles,
  bubbles: Bubbles,
};

export function SceneIcon({ scene, selected }: { scene: Scene; selected: boolean }) {
  const colors = useColors();
  const Icon = ICONS[scene];
  return <Icon size={16} color={selected ? colors.fg : colors.muted} />;
}
