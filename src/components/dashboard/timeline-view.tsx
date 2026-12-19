"use client";

import { useCallback, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { BiomarkerDetailSheet } from "@/components/biomarkers/biomarker-detail-sheet";
import { DataMigrationBanner } from "@/components/dashboard/data-migration-banner";
import {
  InteractiveTimeline,
  type TimelineSelection,
} from "@/components/timeline/interactive-timeline";
import { InterventionDetailCard } from "@/components/timeline/intervention-detail-card";
import { PanelDetailCard } from "@/components/timeline/panel-detail-card";
import { RecoveryDetailCard } from "@/components/timeline/recovery-detail-card";
import { buildTimelineAxisMarkers } from "@/lib/biomarkers/timeline-axis";
import { normalizeSessionDate } from "@/lib/biomarkers/dates";
import { useHasUploadedData } from "@/hooks/use-health-data";
import { useWhoopData } from "@/hooks/use-whoop-data";
import { useHealthStore } from "@/stores/health-store";
import type { BiomarkerReading } from "@/types/health";

function resolveDefaultSelection(
  markers: ReturnType<typeof buildTimelineAxisMarkers>,
  whoopDays: { date: string }[],
  panelFromUrl: string | null,
  interventionFromUrl: string | null,
  recoveryFromUrl: string | null
): TimelineSelection | null {
  if (panelFromUrl && markers.some((m) => m.kind === "panel" && m.panel.session.id === panelFromUrl)) {
    return { kind: "panel", sessionId: panelFromUrl };
  }
  if (
    interventionFromUrl &&
    markers.some((m) => m.kind === "intervention" && m.intervention.id === interventionFromUrl)
  ) {
    return { kind: "intervention", interventionId: interventionFromUrl };
  }
  if (
    recoveryFromUrl &&
    whoopDays.some((d) => normalizeSessionDate(d.date) === normalizeSessionDate(recoveryFromUrl))
  ) {
    return { kind: "recovery", dateKey: normalizeSessionDate(recoveryFromUrl) };
  }
  if (markers.length > 0) {
    const last = markers[markers.length - 1]!;
    if (last.kind === "panel") return { kind: "panel", sessionId: last.panel.session.id };
    return { kind: "intervention", interventionId: last.intervention.id };
  }
  if (whoopDays[0]) {
    return { kind: "recovery", dateKey: normalizeSessionDate(whoopDays[0].date) };
  }
  return null;
}

function selectionStillValid(
  selection: TimelineSelection,
  markers: ReturnType<typeof buildTimelineAxisMarkers>,
  whoopDays: { date: string }[]
): boolean {
  if (selection.kind === "panel") {
    return markers.some((m) => m.kind === "panel" && m.panel.session.id === selection.sessionId);
  }
  if (selection.kind === "intervention") {
    return markers.some(
      (m) => m.kind === "intervention" && m.intervention.id === selection.interventionId
    );
  }
  return whoopDays.some((d) => normalizeSessionDate(d.date) === selection.dateKey);
}

export function TimelineView() {
  const searchParams = useSearchParams();
  const sessions = useHealthStore((s) => s.testSessions);
  const interventions = useHealthStore((s) => s.interventions);
  const biomarkers = useHealthStore((s) => s.biomarkers);
  const hasUploaded = useHasUploadedData();
  const { days: whoopDays, demo: whoopDemo, data: whoopData } = useWhoopData();

  const markers = useMemo(
    () => buildTimelineAxisMarkers(sessions, interventions, whoopDays),
    [sessions, interventions, whoopDays]
  );

  const panelFromUrl = searchParams.get("panel");
  const interventionFromUrl = searchParams.get("intervention");
  const recoveryFromUrl = searchParams.get("recovery");

  const defaultSelection = useMemo(
    () =>
      resolveDefaultSelection(
        markers,
        whoopDays,
        panelFromUrl,
        interventionFromUrl,
        recoveryFromUrl
      ),
    [markers, whoopDays, panelFromUrl, interventionFromUrl, recoveryFromUrl]
  );

  const [userSelection, setUserSelection] = useState<TimelineSelection | null>(null);
  const selection =
    userSelection && selectionStillValid(userSelection, markers, whoopDays)
      ? userSelection
      : defaultSelection;

  const [selectedBiomarker, setSelectedBiomarker] = useState<BiomarkerReading | null>(null);

  const selectedPanel = useMemo(() => {
    if (selection?.kind !== "panel") return null;
    const m = markers.find((x) => x.kind === "panel" && x.panel.session.id === selection.sessionId);
    return m?.kind === "panel" ? m.panel : null;
  }, [markers, selection]);

  const selectedIntervention = useMemo(() => {
    if (selection?.kind !== "intervention") return null;
    return interventions.find((i) => i.id === selection.interventionId) ?? null;
  }, [interventions, selection]);

  const selectedRecovery = useMemo(() => {
    if (selection?.kind !== "recovery") return null;
    return (
      whoopDays.find((d) => normalizeSessionDate(d.date) === selection.dateKey) ?? null
    );
  }, [selection, whoopDays]);

  const handleSelectMarker = useCallback(
    (markerId: string) => {
      const b = biomarkers[markerId];
      if (b) setSelectedBiomarker(b);
    },
    [biomarkers]
  );

  if (markers.length === 0 && whoopDays.length === 0) {
    return (
      <>
        <DataMigrationBanner />
        <p className="rounded-xl border border-dashed border-white/10 p-8 text-center text-sm text-muted-foreground">
          Your timeline is empty.{" "}
          <Link href="/upload" className="text-teal-400 hover:underline">
            Upload lab PDFs
          </Link>
          ,{" "}
          <Link href="/interventions" className="text-teal-400 hover:underline">
            log an intervention
          </Link>
          , or{" "}
          <Link href="/wearables" className="text-sky-400 hover:underline">
            connect WHOOP
          </Link>
          .
        </p>
      </>
    );
  }

  return (
    <>
      <DataMigrationBanner />

      <p className="mb-6 text-xs text-muted-foreground">
        {sessions.length} lab panel{sessions.length !== 1 ? "s" : ""}
        {interventions.length > 0 &&
          ` · ${interventions.length} intervention${interventions.length !== 1 ? "s" : ""}`}
        {whoopDays.length > 0 &&
          ` · ${whoopData?.daysOnRecord ?? whoopDays.length} WHOOP day${
            (whoopData?.daysOnRecord ?? whoopDays.length) !== 1 ? "s" : ""
          }${whoopDemo ? " (demo)" : ""}`}
        {!hasUploaded && interventions.length > 0 && " · add labs to correlate with protocols"}
      </p>

      <div className="space-y-8 rounded-2xl border border-white/[0.06] bg-card/40 p-6 backdrop-blur-xl sm:p-8">
        <InteractiveTimeline
          markers={markers}
          selection={selection}
          onSelect={setUserSelection}
          whoopDays={whoopDays}
          whoopDemo={whoopDemo}
        />

        {selection?.kind === "intervention" ? (
          <InterventionDetailCard intervention={selectedIntervention} />
        ) : selection?.kind === "recovery" ? (
          <RecoveryDetailCard snapshot={selectedRecovery} demo={whoopDemo} />
        ) : (
          <PanelDetailCard panel={selectedPanel} onSelectMarker={handleSelectMarker} />
        )}
      </div>

      <BiomarkerDetailSheet
        biomarker={selectedBiomarker}
        open={selectedBiomarker !== null}
        onOpenChange={(open) => !open && setSelectedBiomarker(null)}
      />
    </>
  );
}
