import { normalizeSessionDate } from "@/lib/biomarkers/dates";
import {
  buildTimelinePanels,
  type TimelinePanel,
} from "@/lib/biomarkers/timeline-panels";
import {
  computeTimelineDateRange,
  positionPercentForDate,
  type TimelineDateRange,
} from "@/lib/whoop/timeline";
import type { Intervention, WearableSnapshot } from "@/types/health";
import type { TestSession } from "@/types/ingestion";

function dateToMs(dateKey: string): number {
  const [y, m, d] = normalizeSessionDate(dateKey).split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

export interface TimelineInterventionMarker {
  kind: "intervention";
  intervention: Intervention;
  dateKey: string;
  positionPercent: number;
}

export type TimelineAxisMarker =
  | { kind: "panel"; panel: TimelinePanel }
  | TimelineInterventionMarker;

export function collectTimelineDateKeys(
  sessions: TestSession[],
  interventions: Intervention[],
  whoopDays: WearableSnapshot[] = []
): string[] {
  const panels = buildTimelinePanels(sessions);
  return [
    ...panels.map((p) => p.dateKey),
    ...interventions.map((i) => normalizeSessionDate(i.startDate)),
    ...whoopDays.map((d) => normalizeSessionDate(d.date)),
  ];
}

export function buildTimelineAxisMarkers(
  sessions: TestSession[],
  interventions: Intervention[],
  whoopDays: WearableSnapshot[] = []
): TimelineAxisMarker[] {
  const panels = buildTimelinePanels(sessions);
  const dateKeys = collectTimelineDateKeys(sessions, interventions, whoopDays);
  const range = computeTimelineDateRange(dateKeys);

  if (!range) return [];

  const panelMarkers: TimelineAxisMarker[] = panels.map((panel) => ({
    kind: "panel",
    panel: {
      ...panel,
      positionPercent: positionPercentForDate(panel.dateKey, range),
    },
  }));

  const interventionMarkers: TimelineInterventionMarker[] = interventions.map((intervention) => {
    const dateKey = normalizeSessionDate(intervention.startDate);
    return {
      kind: "intervention",
      intervention,
      dateKey,
      positionPercent: positionPercentForDate(dateKey, range),
    };
  });

  return [...panelMarkers, ...interventionMarkers].sort(
    (a, b) => dateToMs(getMarkerDateKey(a)) - dateToMs(getMarkerDateKey(b))
  );
}

export function getTimelineRangeFromMarkers(
  markers: TimelineAxisMarker[],
  whoopDays: WearableSnapshot[] = []
): TimelineDateRange | null {
  const keys = [
    ...markers.map(getMarkerDateKey),
    ...whoopDays.map((d) => normalizeSessionDate(d.date)),
  ];
  return computeTimelineDateRange(keys);
}

export function getMarkerDateKey(marker: TimelineAxisMarker): string {
  return marker.kind === "panel" ? marker.panel.dateKey : marker.dateKey;
}

export function getMarkerId(marker: TimelineAxisMarker): string {
  return marker.kind === "panel" ? marker.panel.session.id : marker.intervention.id;
}

export function getTimelineYearSpanFromMarkers(
  markers: TimelineAxisMarker[]
): { start: number; end: number } | null {
  if (markers.length === 0) return null;
  const years = markers.map((m) => parseInt(getMarkerDateKey(m).slice(0, 4), 10));
  return { start: Math.min(...years), end: Math.max(...years) };
}
