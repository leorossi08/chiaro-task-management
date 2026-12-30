import { SHEET_WIDTH, type Stroke } from "./strokes";

export interface PaperLook {
  background: string;
  rule: string;
  inks: string[];
}

export type Tool = { kind: "pen"; ink: number; width: number } | { kind: "eraser" };

/** What the app tells the sheet. Fields left out stay as they are. */
export interface ToPaper {
  look?: PaperLook;
  tool?: Tool;
  finger?: boolean;
  strokes?: Stroke[];
}

/** What the sheet tells the app. */
export type FromPaper =
  | { type: "ready" }
  | { type: "add"; stroke: Stroke }
  | { type: "erase"; ids: string[] }
  /** A finger touched the sheet before any pen did. */
  | { type: "finger" };

/**
 * The sheet is a small web page: a browser delivers every point and the pressure of the pen, also in
 * Expo Go, while the gesture library skips the points between two frames.
 */
export const paperPage = (background: string) => `<!doctype html>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'">
<style>
html,body{margin:0;height:100%;overflow:hidden;background:${background};overscroll-behavior:none}
canvas{position:fixed;inset:0;width:100%;height:100%;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent}
#live{cursor:crosshair}
</style>
<canvas id="done"></canvas><canvas id="live"></canvas>
<script>
"use strict";
const WIDTH = ${SHEET_WIDTH}, LINE = 32, FIRST_LINE = 74, REACH = 10, STEP = 0.7;
const done = document.getElementById("done"), live = document.getElementById("live");
let look = { background: "${background}", rule: "transparent", inks: [] };
let tool = { kind: "eraser" }, finger = false, strokes = [];
let pointer = null, writing = null, erased = null, last = null, penSeen = false, made = 0;

const say = (message) => {
  const text = JSON.stringify(message);
  if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(text);
  else parent.postMessage(text, "*");
};
const scale = () => innerWidth / WIDTH;

function clean(canvas) {
  const ratio = devicePixelRatio || 1;
  const width = Math.round(innerWidth * ratio), height = Math.round(innerHeight * ratio);
  if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
  const pen = canvas.getContext("2d"), k = scale() * ratio;
  pen.setTransform(k, 0, 0, k, 0, 0);
  pen.clearRect(0, 0, WIDTH, innerHeight / scale());
  pen.lineCap = pen.lineJoin = "round";
  return pen;
}

function draw(pen, { points, ink, width }) {
  pen.strokeStyle = pen.fillStyle = look.inks[ink] || "gray";
  const thick = (pressure) => Math.max(0.6, width * (0.35 + 1.3 * pressure));
  let from = points[0];
  if (points.length === 1) {
    pen.beginPath();
    pen.arc(from[0], from[1], thick(from[2]) / 2, 0, 7);
    pen.fill();
    return;
  }
  for (let i = 1; i < points.length; i++) {
    const at = points[i], after = points[i + 1];
    const to = after ? [(at[0] + after[0]) / 2, (at[1] + after[1]) / 2] : at;
    pen.lineWidth = thick((points[i - 1][2] + at[2]) / 2);
    pen.beginPath();
    pen.moveTo(from[0], from[1]);
    pen.quadraticCurveTo(at[0], at[1], to[0], to[1]);
    pen.stroke();
    from = to;
  }
}

function drawAll() {
  const pen = clean(done);
  pen.fillStyle = look.rule;
  for (let y = FIRST_LINE; y < innerHeight / scale(); y += LINE) pen.fillRect(0, y, WIDTH, 1);
  for (const stroke of strokes) if (!erased || !erased.has(stroke.id)) draw(pen, stroke);
}

function drawLive() {
  const pen = clean(live);
  if (writing && writing.points.length > 0) draw(pen, writing);
}

function distance(x, y, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1], long = dx * dx + dy * dy;
  const t = long ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / long)) : 0;
  return Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy);
}
const touches = ({ points, width }, x, y) =>
  points.some((point, i) => distance(x, y, points[Math.max(0, i - 1)], point) < REACH + width / 2);

function follow(event) {
  const steps = event.getCoalescedEvents ? event.getCoalescedEvents() : [];
  let gone = false;
  for (const step of steps.length > 0 ? steps : [event]) {
    const x = step.clientX / scale(), y = step.clientY / scale();
    if (erased) {
      for (const stroke of strokes) {
        if (!erased.has(stroke.id) && touches(stroke, x, y)) { erased.add(stroke.id); gone = true; }
      }
      continue;
    }
    // Closer than the eye can tell: only makes the note larger.
    if (last && Math.hypot(x - last[0], y - last[1]) < STEP) continue;
    let pressure = step.pressure;
    if (event.pointerType !== "pen") {
      // Fingers and mice do not measure pressure, so speed takes its place.
      const speed = last ? Math.hypot(x - last[0], y - last[1]) : 0;
      pressure = last ? last[2] * 0.7 + 0.3 * Math.max(0.2, 0.75 - speed / 40) : 0.5;
    }
    last = [Math.round(x * 10) / 10, Math.round(y * 10) / 10, Math.round(Math.min(1, pressure) * 100) / 100];
    writing.points.push(last);
  }
  if (writing) drawLive();
  else if (gone) drawAll();
}

live.onpointerdown = (event) => {
  event.preventDefault();
  if (event.pointerType === "touch" && !finger) {
    if (!penSeen) say({ type: "finger" });
    return;
  }
  if (event.pointerType === "pen") penSeen = true;
  if (pointer !== null) return;
  pointer = event.pointerId;
  live.setPointerCapture(pointer);
  last = null;
  if (tool.kind === "eraser") erased = new Set();
  else writing = { id: Date.now().toString(36) + "-" + made++, ink: tool.ink, width: tool.width, points: [] };
  follow(event);
};
live.onpointermove = (event) => { if (event.pointerId === pointer) follow(event); };

function finish(event, keep) {
  if (event.pointerId !== pointer) return;
  const stroke = writing, ids = erased ? [...erased] : [];
  pointer = writing = erased = null;
  if (keep && stroke) {
    strokes = [...strokes, stroke];
    draw(done.getContext("2d"), stroke);
    say({ type: "add", stroke });
  } else if (keep && ids.length > 0) {
    strokes = strokes.filter(({ id }) => !ids.includes(id));
    say({ type: "erase", ids });
  } else if (ids.length > 0) drawAll();
  drawLive();
}
live.onpointerup = (event) => finish(event, true);
// Android cancels a touch that turns out to be the palm.
live.onpointercancel = (event) => finish(event, false);
oncontextmenu = (event) => event.preventDefault();

window.receive = (message) => {
  if (message.look) { look = message.look; document.documentElement.style.background = document.body.style.background = look.background; }
  if (message.tool) tool = message.tool;
  if (message.finger !== undefined) finger = message.finger;
  if (message.strokes) strokes = message.strokes;
  if (message.look || message.strokes) drawAll();
};
onmessage = (event) => { if (event.source === parent && parent !== window) receive(JSON.parse(event.data)); };
onresize = () => { drawAll(); drawLive(); };
say({ type: "ready" });
</script>`;
