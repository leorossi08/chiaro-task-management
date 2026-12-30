import { useEffect, useRef } from "react";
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
  twinkle,
  type Scene,
} from "./scene";
import { useScene, useTheme } from "./theme";

type Draw = (ctx: CanvasRenderingContext2D, width: number, height: number, time: number) => void;

const wrap = (value: number, size: number) => ((value % size) + size) % size;

/** Prepares the particles for a screen size and returns how to draw one moment of them. */
function painter(
  scene: Exclude<Scene, "none">,
  width: number,
  height: number,
  color: string,
  light: boolean,
): Draw {
  // Bigger screens get more, up to a point that stays light and cheap.
  const density = Math.min(3, Math.max(1, (width * height) / BASE_AREA));
  const layers = <T extends { count: number }>(list: readonly T[]) =>
    list.map((layer, index) => ({
      ...layer,
      items: scatter(Math.round(layer.count * density), index + 1),
    }));

  if (scene === "snow") {
    const snow = layers(SNOW);
    return (ctx, w, h, time) => {
      for (const layer of snow) {
        ctx.globalAlpha = layer.opacity;
        for (const flake of layer.items) {
          const x = flake.x * w + Math.sin(time * 0.6 + flake.z * 6.28) * layer.sway;
          const y = wrap(flake.y * h + (time / layer.seconds) * h, h);
          ctx.beginPath();
          ctx.arc(x, y, layer.radius, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    };
  }

  if (scene === "rain") {
    const rain = layers(RAIN);
    const slope = Math.tan((RAIN_TILT * Math.PI) / 180);
    return (ctx, w, h, time) => {
      for (const layer of rain) {
        ctx.globalAlpha = layer.opacity;
        ctx.lineWidth = layer.width;
        ctx.beginPath();
        for (const drop of layer.items) {
          const y = wrap(drop.y * h + (time / layer.seconds) * h, h);
          // Drops start a bit to the right of where they would end without the wind.
          const x = wrap(drop.x * w - y * slope, w);
          ctx.moveTo(x, y);
          ctx.lineTo(x - layer.length * slope, y + layer.length);
        }
        ctx.stroke();
      }
    };
  }

  if (scene === "stars") {
    // Dark dots on a light tone weigh more than light ones on a dark tone.
    const strength = light ? 0.55 : 1;
    const angle = (SHOOTING_ANGLE * Math.PI) / 180;
    const dx = -Math.cos(angle);
    const dy = -Math.sin(angle);
    return (ctx, w, h, time) => {
      for (const star of STARS) {
        const alpha = star.opacity * strength * twinkle(time, star.group);
        // The glow: two faint rings around the point.
        for (const [grow, part] of [[5, 0.06], [2.5, 0.12], [0, 1]] as const) {
          ctx.globalAlpha = alpha * part;
          ctx.beginPath();
          ctx.arc(star.x * w, star.y * h, star.radius + grow, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.lineWidth = 1;
      for (const star of SHOOTING_STARS) {
        const { progress, opacity } = shooting(time, star.seconds, star.delay);
        if (opacity <= 0) continue;
        const half = star.length / 2;
        const x = star.x * w + half + dx * SHOOTING_DISTANCE * progress;
        const y = star.y * h + dy * SHOOTING_DISTANCE * progress;
        const trail = ctx.createLinearGradient(x + dx * half, y + dy * half, x - dx * half, y - dy * half);
        trail.addColorStop(0, color);
        trail.addColorStop(1, "transparent");
        // Fainter than this it would be lost on a light tone.
        ctx.globalAlpha = light ? opacity * 1.6 : opacity * 2;
        ctx.strokeStyle = trail;
        ctx.beginPath();
        ctx.moveTo(x + dx * half, y + dy * half);
        ctx.lineTo(x - dx * half, y - dy * half);
        ctx.stroke();
      }
    };
  }

  if (scene === "fireflies") {
    const glow = FIREFLY_COLORS[light ? "light" : "dark"];
    return (ctx, w, h, time) => {
      ctx.fillStyle = glow;
      for (const fly of FIREFLIES) {
        const pulse = 0.55 + 0.45 * Math.sin(time * 1.3 + fly.group * 1.7);
        const x = fly.x * w + Math.sin(time * 0.23 + fly.group) * 26;
        const y = fly.y * h + Math.cos(time * 0.31 + fly.group * 2) * 20;
        for (const [grow, part] of [[6, 0.08], [3, 0.16], [0, 0.9]] as const) {
          ctx.globalAlpha = pulse * part;
          ctx.beginPath();
          ctx.arc(x, y, fly.radius + grow, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    };
  }

  if (scene === "bubbles") {
    const bubbles = layers(BUBBLES);
    return (ctx, w, h, time) => {
      ctx.lineWidth = 1;
      for (const layer of bubbles) {
        ctx.globalAlpha = layer.opacity;
        for (const bubble of layer.items) {
          const x = bubble.x * w + Math.sin(time * 0.5 + bubble.z * 6.28) * layer.sway;
          const y = wrap(bubble.y * h - (time / layer.seconds) * h, h);
          ctx.beginPath();
          ctx.arc(x, y, layer.radius, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
    };
  }

  const dust = scatter(Math.round(30 * density), 11);
  return (ctx, w, h, time) => {
    ctx.globalAlpha = 0.25;
    for (const speck of dust) {
      ctx.fillRect(speck.x * w, speck.y * h, 1, 1);
    }
    ctx.lineWidth = 1.2;
    ctx.lineJoin = "round";
    for (const rock of ROCKS) {
      const x = wrap(rock.x * w + rock.vx * time, w + ROCK_MARGIN * 2) - ROCK_MARGIN;
      const y = wrap(rock.y * h + rock.vy * time, h + ROCK_MARGIN * 2) - ROCK_MARGIN;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rock.spin * time);
      ctx.globalAlpha = rock.opacity;
      ctx.beginPath();
      rock.points.forEach((point, index) =>
        index ? ctx.lineTo(point.x, point.y) : ctx.moveTo(point.x, point.y),
      );
      ctx.closePath();
      ctx.stroke();
      ctx.restore();
    }
  };
}

function Canvas({ scene }: { scene: Exclude<Scene, "none"> }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const { theme, tone } = useTheme();

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const color = getComputedStyle(document.documentElement).getPropertyValue("--color-fg").trim();
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let draw: Draw;
    let width = 0;
    let height = 0;
    let frame = 0;

    function paint(now: number) {
      ctx!.clearRect(0, 0, width, height);
      ctx!.fillStyle = color;
      ctx!.strokeStyle = color;
      // Without motion the first moment stays: no shooting star has started yet.
      draw(ctx!, width, height, still ? 0 : now / 1000);
      // Hidden tabs stop asking for frames on their own.
      if (!still) frame = requestAnimationFrame(paint);
    }

    function resize() {
      cancelAnimationFrame(frame);
      const scale = Math.min(2, window.devicePixelRatio || 1);
      width = canvas!.clientWidth;
      height = canvas!.clientHeight;
      canvas!.width = width * scale;
      canvas!.height = height * scale;
      ctx!.setTransform(scale, 0, 0, scale, 0, 0);
      draw = painter(scene, width, height, color, theme === "light");
      paint(performance.now());
    }

    resize();
    window.addEventListener("resize", resize);
    return () => {
      window.removeEventListener("resize", resize);
      cancelAnimationFrame(frame);
    };
  }, [scene, theme, tone]);

  // Behind everything on the page: the containers that cover it are see-through (index.css).
  return (
    <canvas
      ref={ref}
      aria-hidden
      className="pointer-events-none fixed inset-0 -z-10 h-[100lvh] w-full"
    />
  );
}

export function SceneBackground() {
  const scene = useScene();
  return scene === "none" ? null : <Canvas scene={scene} />;
}
