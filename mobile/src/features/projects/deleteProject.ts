import type { AccountData } from "@/features/account/AccountProvider";
import { ApiError } from "@/sync/api";

type Needs = Pick<AccountData, "store" | "syncer" | "send">;

/**
 * The only change that needs internet: it erases every task of the project for good, so it
 * must not wait in a queue and surprise the person days later.
 */
export async function deleteProject({ store, syncer, send }: Needs, id: string): Promise<void> {
  // First, what is waiting: the project itself may not exist in the server yet.
  await syncer.sync();
  if (syncer.state.problem === "offline") throw new ApiError(0, "network_error");
  await send({ method: "DELETE", path: `/projects/${id}` }).catch((err: unknown) => {
    if (!(err instanceof ApiError) || err.code !== "project_not_found") throw err;
  });
  await store.removeProject(id);
}
