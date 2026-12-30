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
  const { data } = await send<unknown>({ path: "/auth/me/export" });
  return { text: JSON.stringify(data, null, 2), leftOut: (await store.outbox()).length };
}
