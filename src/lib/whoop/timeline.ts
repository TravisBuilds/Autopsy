import { normalizeSessionDate } from "@/lib/biomarkers/dates";
import type { WearableSnapshot } from "@/types/health";

function dateToMs(dateKey: string): number {
  const [y, m, d] = normalizeSessionDate(dateKey).split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

export interface TimelineDateRange {
  minMs: number;
  maxMs: number;
  span: number;
}

export function computeTimelineDateRange(
  dateKeys: string[]
): TimelineDateRange | null {
  if (dateKeys.length === 0) return null;
  const ms = dateKeys.map(dateToMs);
  const minMs = Math.min(...ms);
  const maxMs = Math.max(...ms);
  return { minMs, maxMs, span: maxMs - minMs || 1 };
}

export function positionPercentForDate(
  dateKey: string,
  range: TimelineDateRange
): number {
  return ((dateToMs(normalizeSessionDate(dateKey)) - range.minMs) / range.span) * 100;
}

export interface WhoopRecoveryPoint {
  dateKey: string;
  positionPercent: number;
  snapshot: WearableSnapshot;
}

/**
 * Map WHOOP days onto a shared timeline axis. Caps dense daily series by
 * keeping endpoints + weekly samples + local recovery extremes so the axis
 * stays readable while hover still has context via the continuous band.
 */
export function buildWhoopRecoveryPoints(
  days: WearableSnapshot[],
  range: TimelineDateRange,
  opts?: { maxInteractive?: number }
): WhoopRecoveryPoint[] {
  const maxInteractive = opts?.maxInteractive ?? 24;
  const scored = [...days]
    .filter((d) => d.recovery > 0)
    .map((d) => ({
      dateKey: normalizeSessionDate(d.date),
      snapshot: d,
    }))
    .sort((a, b) => a.dateKey.localeCompare(b.dateKey));

  if (scored.length === 0) return [];

  const byDate = new Map(scored.map((s) => [s.dateKey, s]));
  const keep = new Set<string>();

  keep.add(scored[0]!.dateKey);
  keep.add(scored[scored.length - 1]!.dateKey);

  // Weekly samples
  for (const row of scored) {
    const day = new Date(`${row.dateKey}T00:00:00.000Z`).getUTCDay();
    if (day === 1) keep.add(row.dateKey); // Mondays
  }

  // Local extrema (recovery peaks / troughs)
  for (let i = 1; i < scored.length - 1; i++) {
    const prev = scored[i - 1]!.snapshot.recovery;
    const cur = scored[i]!.snapshot.recovery;
    const next = scored[i + 1]!.snapshot.recovery;
    if ((cur >= prev && cur >= next) || (cur <= prev && cur <= next)) {
      if (Math.abs(cur - prev) >= 8 || Math.abs(cur - next) >= 8) {
        keep.add(scored[i]!.dateKey);
      }
    }
  }

  let selected = [...keep]
    .map((k) => byDate.get(k)!)
    .filter(Boolean)
    .sort((a, b) => a.dateKey.localeCompare(b.dateKey));

  if (selected.length > maxInteractive) {
    // Evenly thin while keeping ends
    const step = Math.ceil(selected.length / maxInteractive);
    selected = selected.filter((_, i) => i === 0 || i === selected.length - 1 || i % step === 0);
  }

  // Always include full continuous series for the band path; interactive dots use selected
  return selected.map((row) => ({
    dateKey: row.dateKey,
    positionPercent: positionPercentForDate(row.dateKey, range),
    snapshot: row.snapshot,
  }));
}

/** Full chronological series for SVG recovery band (every scored day). */
export function buildWhoopRecoveryBand(
  days: WearableSnapshot[],
  range: TimelineDateRange
): WhoopRecoveryPoint[] {
  return [...days]
    .filter((d) => d.recovery > 0)
    .map((d) => {
      const dateKey = normalizeSessionDate(d.date);
      return {
        dateKey,
        positionPercent: positionPercentForDate(dateKey, range),
        snapshot: d,
      };
    })
    .sort((a, b) => a.dateKey.localeCompare(b.dateKey));
}

export function recoveryYPercent(recovery: number): number {
  return Math.min(100, Math.max(0, 100 - recovery));
}
