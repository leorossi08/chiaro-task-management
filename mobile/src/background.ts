import { registerWidgetTaskHandler } from "react-native-android-widget";
import { session } from "./currentSession";
import type { Account } from "./session";
import { answerReminder } from "./features/reminders/answer";
import { taskOfNotice } from "./features/reminders/plan";
import { refreshReminders } from "./features/reminders/refresh";
import { finishOp } from "./features/tasks/column";
import { allowBackgroundSync, defineBackgroundSync } from "./platform/backgroundSync";
import { drawWidget, FINISH, refreshWidget } from "./platform/homeWidget";
import { notices } from "./platform/notifications";

/** Android gives about 30 seconds. What does not leave in time goes when the app is opened. */
const SYNC_MS = 15_000;

async function openAccount(): Promise<Account | null> {
  await session.boot();
  return session.state.account;
}

function sync({ syncer }: Account): Promise<void> {
  const limit = new Promise<void>((resolve) => setTimeout(resolve, SYNC_MS));
  return Promise.race([syncer.sync(), limit]);
}

/** Brings what changed on the site and leaves the reminders and the widget as it asks. */
async function catchUp(account: Account): Promise<void> {
  await sync(account);
  await refreshReminders(account.store);
  await refreshWidget(account.store);
}

defineBackgroundSync(async () => {
  const account = await openAccount();
  if (account && !account.needsLogin) await catchUp(account);
});

session.subscribe(() => {
  const { phase } = session.state;
  if (phase !== "loading") void allowBackgroundSync(phase === "ready").catch(() => undefined);
});

notices.onButton(async (button, noticeId) => {
  const account = await openAccount();
  if (account) {
    await answerReminder(account.store, button, taskOfNotice(noticeId), new Date());
    await refreshReminders(account.store);
    await refreshWidget(account.store);
  }
  await notices.dismiss(noticeId);
  if (account && button === "finish") await sync(account);
});

registerWidgetTaskHandler(async ({ widgetAction, clickAction, clickActionData, renderWidget }) => {
  if (widgetAction === "WIDGET_DELETED") return;
  const account = await openAccount();
  if (account && clickAction === FINISH) {
    const at = new Date().toISOString();
    const op = finishOp(await account.store.tasks(), String(clickActionData?.id), at);
    if (op) await account.store.write(op);
  }
  renderWidget(await drawWidget(account?.store ?? null));
  if (!account || widgetAction === "WIDGET_RESIZED") return;
  // Also brings what changed on the site, with the app closed.
  await sync(account);
  renderWidget(await drawWidget(account.store));
  await refreshReminders(account.store);
});
