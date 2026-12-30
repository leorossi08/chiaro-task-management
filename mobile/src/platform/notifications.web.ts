import type { Notice, NoticeCenter } from "./notice";

const pending = new Map<string, Notice & { signature: string }>();
// For the tests of the browser preview, which shows no notifications.
Object.assign(globalThis, { chiaroNotices: pending });

export const notices: NoticeCenter = {
  nameChannels: async () => undefined,
  nameButtons: async () => undefined,
  scheduled: async () => new Map([...pending].map(([id, { signature }]) => [id, signature])),
  schedule: async (notice, signature) => void pending.set(notice.id, { ...notice, signature }),
  cancel: async (id) => void pending.delete(id),
  dismiss: async () => undefined,
  clear: async () => pending.clear(),
  permission: async () => "granted",
  ask: async () => "granted",
  exact: async () => true,
  askExact: async () => undefined,
  onTap: () => () => undefined,
  onButton: () => undefined,
};
