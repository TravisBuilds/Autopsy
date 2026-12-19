import type { WhoopDashboardData } from "@/lib/whoop/types";
import type { WearableSnapshot } from "@/types/health";

/** Labeled demo series for disconnected / missing-env fallback. */
export function buildDemoWhoopDashboard(): WhoopDashboardData {
  const days = buildDemoWhoopHistory();
  const latest = days[0] ?? null;
  const history = days.slice(1);

  return {
    profile: null,
    latest,
    history,
    status: latest ? "ready" : "empty",
    connected: false,
    daysOnRecord: days.length,
    lastSyncedAt: null,
  };
}

function buildDemoWhoopHistory(): WearableSnapshot[] {
  const seed: Array<Omit<WearableSnapshot, "source">> = [
    { date: "2026-03-11", recovery: 48, hrv: 36, restingHr: 58, sleepScore: 72, strain: 14.2 },
    { date: "2026-03-10", recovery: 61, hrv: 42, restingHr: 55, sleepScore: 78, strain: 11.1 },
    { date: "2026-03-09", recovery: 74, hrv: 49, restingHr: 52, sleepScore: 84, strain: 9.4 },
    { date: "2026-03-08", recovery: 68, hrv: 45, restingHr: 53, sleepScore: 80, strain: 12.0 },
    { date: "2026-03-07", recovery: 55, hrv: 38, restingHr: 56, sleepScore: 70, strain: 13.6 },
    { date: "2026-02-15", recovery: 71, hrv: 47, restingHr: 51, sleepScore: 82, strain: 10.2 },
    { date: "2026-01-20", recovery: 66, hrv: 44, restingHr: 54, sleepScore: 79, strain: 11.8 },
    { date: "2025-11-12", recovery: 77, hrv: 51, restingHr: 50, sleepScore: 86, strain: 8.7 },
    { date: "2025-10-02", recovery: 58, hrv: 40, restingHr: 57, sleepScore: 74, strain: 12.9 },
    { date: "2025-05-18", recovery: 63, hrv: 43, restingHr: 55, sleepScore: 76, strain: 10.5 },
  ];

  return seed.map((d) => ({ ...d, source: "WHOOP (demo)" }));
}
