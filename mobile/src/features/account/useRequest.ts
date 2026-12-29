import { useState } from "react";
import { errorMessage } from "@/i18n";
import { ApiError } from "@/sync/api";

/** For the few actions that need internet: tells when it is running and what went wrong. */
export function useRequest() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(work: () => Promise<void>): Promise<boolean> {
    setBusy(true);
    setError(null);
    try {
      await work();
      return true;
    } catch (err) {
      setError(errorMessage(err instanceof ApiError ? err.code : "unknown_error"));
      return false;
    } finally {
      setBusy(false);
    }
  }

  return { busy, error, setError, run };
}
