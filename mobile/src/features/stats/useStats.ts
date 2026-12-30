import type { DayActivity, Period } from "@web/features/stats/summary";
import { useIsFocused } from "expo-router";
import { useEffect, useState } from "react";
import { useAccount } from "@/features/account/AccountProvider";
import { errorMessage } from "@/i18n";
import { ApiError } from "@/sync/api";

interface Report {
  /** What was asked for, so that numbers of another choice never appear under this one. */
  key: string;
  /** The period preceded by one of the same length, for the comparison. */
  days: DayActivity[];
  at: string;
}

/**
 * The numbers come from the server, which also knows what was done on the site. The last answer
 * for each choice stays on the phone, to show something without internet.
 */
export function useStats(period: Period, projectId: string) {
  const { store, send, syncedAt } = useAccount();
  const focused = useIsFocused();
  const [report, setReport] = useState<Report | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const key = `stats:${period}:${projectId}`;

  useEffect(() => {
    if (!focused) return;
    let current = true;
    const load = async () => {
      setLoading(true);
      const saved = await store.meta(key);
      if (current && saved) setReport(JSON.parse(saved) as Report);
      try {
        const zone = encodeURIComponent(Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC");
        const project = projectId ? `&project_id=${projectId}` : "";
        const { data } = await send<{ days: DayActivity[] }>({
          path: `/stats?days=${period * 2}&tz=${zone}${project}`,
        });
        if (!current) return;
        const fresh = { key, days: data.days, at: new Date().toISOString() };
        setReport(fresh);
        setError(null);
        await store.setMeta(key, JSON.stringify(fresh));
      } catch (err) {
        if (current) setError(errorMessage(err instanceof ApiError ? err.code : "unknown_error"));
      } finally {
        if (current) setLoading(false);
      }
    };
    void load();
    return () => {
      current = false;
    };
    // syncedAt: after each sync, what was finished on the phone is already counted.
  }, [focused, store, send, key, period, projectId, syncedAt, attempt]);

  return {
    report: report?.key === key ? report : null,
    loading,
    error,
    retry: () => setAttempt((value) => value + 1),
  };
}
