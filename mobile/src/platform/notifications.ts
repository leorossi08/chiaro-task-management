import * as Notifications from "expo-notifications";
import type { Notice, NoticeCenter, Permission } from "./notice";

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
  async scheduled() {
    const requests = await Notifications.getAllScheduledNotificationsAsync();
    return new Map(
      requests.map(({ identifier, content }) => [identifier, String(content.data?.signature)]),
    );
  },
  async schedule({ id, at, title, body, link, taskId, channel }: Notice, signature: string) {
    await Notifications.scheduleNotificationAsync({
      identifier: id,
      content: { title, body, sound: true, data: { link, taskId, signature } },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: at,
        channelId: channel,
      },
    });
  },
  cancel: (id) => Notifications.cancelScheduledNotificationAsync(id),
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
      const link = response?.notification.request.content.data?.link;
      if (typeof link !== "string") return;
      Notifications.clearLastNotificationResponse();
      listener(link);
    };
    // The tap that opened the app happened before anyone was listening.
    open(Notifications.getLastNotificationResponse());
    const subscription = Notifications.addNotificationResponseReceivedListener(open);
    return () => subscription.remove();
  },
};
