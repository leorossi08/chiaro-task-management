import i18n from "i18next";
import { requestWidgetUpdate } from "react-native-android-widget";
import type { Store } from "@/data/store";
import { tasksForToday } from "@/features/calendar/today";
import { lock } from "@/features/lock/lock";
import { TodayWidget, type WidgetContent } from "@/features/widget/TodayWidget";
import { appLanguage } from "@/i18n";
import { formatDue } from "@/i18n/format";
import { PALETTES, savedTheme } from "@/ui/theme";

export { FINISH } from "@/features/widget/TodayWidget";

/** The name in app.json. */
const NAME = "Today";
/** Each line is saved as an image, so a long list would be slow to draw. */
const MAX_TASKS = 20;

async function read(store: Store | null): Promise<WidgetContent> {
  if (!store) return { state: "signedOut" };
  const now = new Date();
  const { overdue, today } = tasksForToday(await store.tasks(), now);
  const count = overdue.length + today.length;
  if (lock.enabled()) return { state: "locked", count };
  const language = appLanguage();
  const days = i18n.t("mobile.days", { returnObjects: true });
  const lines = [...overdue, ...today].slice(0, MAX_TASKS).map(({ id, title, due_at }, index) => ({
    id,
    title,
    due: due_at ? formatDue(due_at, language, days, now) : "",
    overdue: index < overdue.length || (due_at !== null && Date.parse(due_at) < now.getTime()),
  }));
  return { state: "tasks", count, lines };
}

/** Follows the theme of the app: the phone's, unless one was chosen. */
export async function drawWidget(store: Store | null) {
  const content = await read(store);
  const theme = savedTheme();
  const draw = (name: keyof typeof PALETTES) => (
    <TodayWidget content={content} colors={PALETTES[name]} />
  );
  return theme === "system" ? { light: draw("light"), dark: draw("dark") } : draw(theme);
}

/** Does nothing when no widget is on the phone's home screen. */
export async function refreshWidget(store: Store | null): Promise<void> {
  const drawing = await drawWidget(store);
  await requestWidgetUpdate({ widgetName: NAME, renderWidget: () => drawing });
}
