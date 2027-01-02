import type { AccountData } from "@/features/account/AccountProvider";
import { ApiError } from "@/sync/api";

type Needs = Pick<AccountData, "store" | "syncer" | "send">;

export interface ExportedData {
  text: string;
  /** Changes the server did not accept, which exist only on this phone. */
  leftOut: number;
}

/** The same file as the site's, made by the server from everything it keeps. */
export async function exportData({ store, syncer, send }: Needs): Promise<ExportedData> {
  // First, what is waiting on the phone: without it the file would be out of date.
  await syncer.sync();
  const { problem } = syncer.state;
  if (problem === "offline" || problem === "server") throw new ApiError(0, "network_error");
  // The notes come one at a time: all their strokes in one answer can pass the largest answer
  // the host sends.
  const { data } = await send<{ notes: { id: string }[] }>({ path: "/auth/me/export?notes=heads" });
  const notes: unknown[] = [];
  for (const { id } of data.notes) notes.push((await send<unknown>({ path: `/notes/${id}` })).data);
  const text = JSON.stringify({ ...data, notes }, null, 2);
  return { text, leftOut: (await store.outbox()).length };
}
