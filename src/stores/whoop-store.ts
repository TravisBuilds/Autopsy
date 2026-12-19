"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { WhoopDashboardData } from "@/lib/whoop/types";
import type { WearableSnapshot } from "@/types/health";

interface WhoopState {
  connected: boolean;
  latest: WearableSnapshot | null;
  history: WearableSnapshot[];
  profile: WhoopDashboardData["profile"];
  status: WhoopDashboardData["status"];
  daysOnRecord: number;
  lastSyncedAt: string | null;
  hydratedFromApi: boolean;

  applyDashboard: (data: WhoopDashboardData) => void;
  markDisconnected: () => void;
  clearWhoopData: () => void;
}

const empty = {
  connected: false,
  latest: null as WearableSnapshot | null,
  history: [] as WearableSnapshot[],
  profile: null as WhoopDashboardData["profile"],
  status: "empty" as WhoopDashboardData["status"],
  daysOnRecord: 0,
  lastSyncedAt: null as string | null,
};

export const useWhoopStore = create<WhoopState>()(
  persist(
    (set) => ({
      ...empty,
      hydratedFromApi: false,

      applyDashboard: (data) =>
        set({
          connected: data.connected,
          latest: data.latest,
          history: data.history,
          profile: data.profile,
          status: data.status,
          daysOnRecord: data.daysOnRecord,
          lastSyncedAt: data.lastSyncedAt,
          hydratedFromApi: true,
        }),

      markDisconnected: () => set({ connected: false }),

      clearWhoopData: () => set({ ...empty, hydratedFromApi: false }),
    }),
    {
      name: "pulse-whoop",
      version: 1,
      partialize: (s) => ({
        connected: s.connected,
        latest: s.latest,
        history: s.history,
        profile: s.profile,
        status: s.status,
        daysOnRecord: s.daysOnRecord,
        lastSyncedAt: s.lastSyncedAt,
      }),
    }
  )
);

export function whoopDaysFromStore(state: {
  latest: WearableSnapshot | null;
  history: WearableSnapshot[];
}): WearableSnapshot[] {
  return state.latest ? [state.latest, ...state.history] : [...state.history];
}
