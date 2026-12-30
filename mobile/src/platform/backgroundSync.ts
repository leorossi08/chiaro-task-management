import * as BackgroundTask from "expo-background-task";
import * as TaskManager from "expo-task-manager";

const NAME = "sync";

/** In minutes. Android accepts no less, and waits longer when it wants to save battery. */
const EVERY = 15;

/** What Android runs from time to time with the app closed. Must be called on loading. */
export function defineBackgroundSync(work: () => Promise<void>): void {
  TaskManager.defineTask(NAME, async () => {
    try {
      await work();
      return BackgroundTask.BackgroundTaskResult.Success;
    } catch {
      return BackgroundTask.BackgroundTaskResult.Failed;
    }
  });
}

export async function allowBackgroundSync(allowed: boolean): Promise<void> {
  if (allowed === (await TaskManager.isTaskRegisteredAsync(NAME))) return;
  if (allowed) await BackgroundTask.registerTaskAsync(NAME, { minimumInterval: EVERY });
  else await BackgroundTask.unregisterTaskAsync(NAME);
}
