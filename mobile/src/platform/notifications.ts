import * as Notifications from "expo-notifications";
import * as TaskManager from "expo-task-manager";
import type { Button, Notice, NoticeCenter, Permission } from "./notice";

const BUTTONS_TASK = "chiaro.reminder-buttons";
const CATEGORY = "task";

const isButton = (action: string): action is Button => action === "finish" || action === "snooze";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

const toPermission = (response: { granted: boolean; canAskAgain: boolean }): Permission =>
  response.granted ? "granted" : response.canAskAgain ? "ask" : "blocked";

/** Everything is scheduled on the phone itself. No server or push service takes part. */
export const notices: NoticeCenter = {
  async nameChannels(names) {
    for (const [id, name] of Object.entries(names)) {
      const importance = Notifications.AndroidImportance.HIGH;
      await Notifications.setNotificationChannelAsync(id, { name, importance });
    }
  },
  async nameButtons(names) {
    await Notifications.setNotificationCategoryAsync(
      CATEGORY,
      (["finish", "snooze"] as const).map((identifier) => ({
        identifier,
        buttonTitle: names[identifier],
        options: { opensAppToForeground: false },
      })),
    );
  },
  async scheduled() {
    const requests = await Notifications.getAllScheduledNotificationsAsync();
    return new Map(
      requests.map(({ identifier, content }) => [identifier, String(content.data?.signature)]),
    );
  },
  async schedule({ id, at, title, body, link, buttons, channel }: Notice, signature: string) {
    await Notifications.scheduleNotificationAsync({
      identifier: id,
      content: {
        title,
        body,
        sound: true,
        data: { link, signature },
        ...(buttons ? { categoryIdentifier: CATEGORY } : {}),
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: at,
        channelId: channel,
      },
    });
  },
  cancel: (id) => Notifications.cancelScheduledNotificationAsync(id),
  dismiss: (id) => Notifications.dismissNotificationAsync(id),
  async clear() {
    await Notifications.cancelAllScheduledNotificationsAsync();
    await Notifications.dismissAllNotificationsAsync();
  },
  permission: async () => toPermission(await Notifications.getPermissionsAsync()),
  ask: async () => toPermission(await Notifications.requestPermissionsAsync()),
  exact: async () => (await Notifications.getExactAlarmPermissionsAsync()).granted,
  async askExact() {
    await Notifications.requestExactAlarmPermissionsAsync();
  },
  onTap(listener) {
    const open = (response: Notifications.NotificationResponse | null) => {
      // A button does its work elsewhere and does not open the app.
      if (!response || isButton(response.actionIdentifier)) return;
      const link = response.notification.request.content.data?.link;
      if (typeof link !== "string") return;
      Notifications.clearLastNotificationResponse();
      listener(link);
    };
    // The tap that opened the app happened before anyone was listening.
    open(Notifications.getLastNotificationResponse());
    const subscription = Notifications.addNotificationResponseReceivedListener(open);
    return () => subscription.remove();
  },
  onButton(listener) {
    const answer = async (response: Notifications.NotificationResponse) => {
      const { actionIdentifier, notification } = response;
      if (isButton(actionIdentifier)) {
        await listener(actionIdentifier, notification.request.identifier);
      }
    };
    // Out of sight or closed, Android runs the task; with the app in use, only the listener.
    TaskManager.defineTask<Notifications.NotificationTaskPayload>(BUTTONS_TASK, async ({ data }) => {
      if (data && "actionIdentifier" in data) await answer(data);
    });
    void Notifications.registerTaskAsync(BUTTONS_TASK).catch(() => undefined);
    Notifications.addNotificationResponseReceivedListener((response) => void answer(response));
  },
};
