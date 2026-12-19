"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { buildDemoWhoopDashboard } from "@/lib/whoop/demo";
import type { WhoopDashboardData } from "@/lib/whoop/types";
import { useAuthStore } from "@/stores/auth-store";
import { useWhoopStore, whoopDaysFromStore } from "@/stores/whoop-store";

function toDashboard(input: {
  profile: WhoopDashboardData["profile"];
  latest: WhoopDashboardData["latest"];
  history: WhoopDashboardData["history"];
  status: WhoopDashboardData["status"];
  connected: boolean;
  daysOnRecord: number;
  lastSyncedAt: string | null;
}): WhoopDashboardData {
  return {
    profile: input.profile,
    latest: input.latest,
    history: input.history,
    status: input.status,
    connected: input.connected,
    daysOnRecord: input.daysOnRecord,
    lastSyncedAt: input.lastSyncedAt,
  };
}

export function useWhoopData(opts?: { allowDemo?: boolean }) {
  const allowDemo = opts?.allowDemo ?? true;
  const user = useAuthStore((s) => s.user);
  const whoopConnected = useAuthStore((s) => s.whoopConnected);
  const applyDashboard = useWhoopStore((s) => s.applyDashboard);
  const markDisconnected = useWhoopStore((s) => s.markDisconnected);

  const connected = useWhoopStore((s) => s.connected);
  const latest = useWhoopStore((s) => s.latest);
  const history = useWhoopStore((s) => s.history);
  const profile = useWhoopStore((s) => s.profile);
  const status = useWhoopStore((s) => s.status);
  const daysOnRecord = useWhoopStore((s) => s.daysOnRecord);
  const lastSyncedAt = useWhoopStore((s) => s.lastSyncedAt);
  const hydratedFromApi = useWhoopStore((s) => s.hydratedFromApi);

  const [fetching, setFetching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** Set only from async fetch paths when the API has no WHOOP history to show. */
  const [emptyDisconnected, setEmptyDisconnected] = useState(false);

  const load = useCallback(
    async (loadOpts?: { sync?: boolean }) => {
      if (!user) return;

      setFetching(true);
      setError(null);
      try {
        const path = loadOpts?.sync ? "/api/whoop/sync" : "/api/whoop/data";
        const res = await fetch(path, {
          method: loadOpts?.sync ? "POST" : "GET",
        });

        if (res.status === 401) {
          const body = (await res.json().catch(() => ({}))) as { error?: string };
          if (body.error === "not_connected" || body.error === "Unauthorized") {
            markDisconnected();
            const existing = useWhoopStore.getState();
            setEmptyDisconnected(existing.daysOnRecord === 0);
            setError(null);
            return;
          }
          throw new Error(body.error ?? `HTTP ${res.status}`);
        }

        if (!res.ok) {
          const body = (await res.json().catch(() => ({}))) as {
            error?: string;
            message?: string;
          };
          throw new Error(body.message ?? body.error ?? `HTTP ${res.status}`);
        }

        applyDashboard((await res.json()) as WhoopDashboardData);
        setEmptyDisconnected(false);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Failed to load WHOOP data");
        const existing = useWhoopStore.getState();
        setEmptyDisconnected(existing.daysOnRecord === 0);
      } finally {
        setFetching(false);
      }
    },
    [applyDashboard, markDisconnected, user]
  );

  useEffect(() => {
    if (!user) return;
    // Mount / reconnect fetch — setState happens in the async response path.
    // eslint-disable-next-line react-hooks/set-state-in-effect -- intentional data load
    void load();
  }, [user, whoopConnected, load]);

  const storedData = useMemo(() => {
    if (!hydratedFromApi && !latest && history.length === 0) return null;
    return toDashboard({
      profile,
      latest,
      history,
      status,
      connected,
      daysOnRecord,
      lastSyncedAt,
    });
  }, [
    hydratedFromApi,
    latest,
    history,
    profile,
    status,
    connected,
    daysOnRecord,
    lastSyncedAt,
  ]);

  const useDemoFallback =
    allowDemo && (!user || emptyDisconnected || (Boolean(user) && daysOnRecord === 0 && !fetching && !connected));

  const demoDashboard = useMemo(
    () => (useDemoFallback && (!user || daysOnRecord === 0) ? buildDemoWhoopDashboard() : null),
    [useDemoFallback, user, daysOnRecord]
  );

  // Never surface persisted WHOOP rows while signed out (another account may have left them).
  const data = user ? (demoDashboard ?? storedData) : demoDashboard;
  const demo = Boolean(demoDashboard);
  const days = useMemo(() => {
    if (demoDashboard) {
      return whoopDaysFromStore(demoDashboard);
    }
    if (!user) return [];
    return whoopDaysFromStore({ latest, history });
  }, [demoDashboard, user, latest, history]);

  return {
    whoopConnected: whoopConnected || Boolean(storedData?.connected),
    data,
    days,
    demo,
    loading: Boolean(user) && fetching,
    error,
    reload: () => load({ sync: true }),
  };
}
