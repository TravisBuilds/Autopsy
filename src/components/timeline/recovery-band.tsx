"use client";

import { useMemo } from "react";
import {
  buildWhoopRecoveryBand,
  buildWhoopRecoveryPoints,
  recoveryYPercent,
  type TimelineDateRange,
} from "@/lib/whoop/timeline";
import { formatWhoopNumber } from "@/lib/whoop/format";
import { formatChartDate } from "@/lib/biomarkers/dates";
import { cn } from "@/lib/utils";
import type { WearableSnapshot } from "@/types/health";

interface RecoveryBandProps {
  days: WearableSnapshot[];
  range: TimelineDateRange;
  selectedDateKey: string | null;
  onSelect: (dateKey: string) => void;
  demo?: boolean;
}

const BAND_HEIGHT = 64;
const CHART_TOP = 14;

export function RecoveryBand({
  days,
  range,
  selectedDateKey,
  onSelect,
  demo,
}: RecoveryBandProps) {
  const band = useMemo(() => buildWhoopRecoveryBand(days, range), [days, range]);
  const points = useMemo(
    () => buildWhoopRecoveryPoints(days, range),
    [days, range]
  );

  if (band.length === 0) return null;

  const linePoints = band
    .map((p) => `${p.positionPercent},${recoveryYPercent(p.snapshot.recovery)}`)
    .join(" ");

  const areaPoints = [
    `${band[0]!.positionPercent},100`,
    ...band.map((p) => `${p.positionPercent},${recoveryYPercent(p.snapshot.recovery)}`),
    `${band[band.length - 1]!.positionPercent},100`,
  ].join(" ");

  const chartHeight = BAND_HEIGHT - CHART_TOP;

  return (
    <div className="relative px-2" style={{ height: BAND_HEIGHT }}>
      <div className="pointer-events-none absolute inset-x-2 top-0 flex justify-between text-[9px] text-muted-foreground/70">
        <span>WHOOP recovery{demo ? " · demo" : ""}</span>
        <span>0–100%</span>
      </div>

      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className="absolute left-2 right-2 overflow-visible"
        style={{ top: CHART_TOP, height: chartHeight }}
        aria-hidden
      >
        <defs>
          <linearGradient id="whoop-recovery-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="rgb(56 189 248)" stopOpacity="0.28" />
            <stop offset="100%" stopColor="rgb(56 189 248)" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        <polygon points={areaPoints} fill="url(#whoop-recovery-fill)" />
        <polyline
          points={linePoints}
          fill="none"
          stroke="rgb(56 189 248)"
          strokeOpacity="0.85"
          strokeWidth="1.25"
          vectorEffect="non-scaling-stroke"
        />
      </svg>

      {points.map((point) => {
        const selected = selectedDateKey === point.dateKey;
        const yRatio = recoveryYPercent(point.snapshot.recovery) / 100;
        const title = [
          `Recovery ${point.snapshot.recovery}%`,
          `HRV ${formatWhoopNumber(point.snapshot.hrv, { hideZero: true, suffix: " ms" })}`,
          `RHR ${formatWhoopNumber(point.snapshot.restingHr, { hideZero: true, suffix: " bpm" })}`,
          `Sleep ${formatWhoopNumber(point.snapshot.sleepScore, { hideZero: true, suffix: "%" })}`,
          formatChartDate(point.dateKey),
        ].join(" · ");

        return (
          <button
            key={point.dateKey}
            type="button"
            title={title}
            onClick={() => onSelect(point.dateKey)}
            className={cn(
              "absolute z-[2] -translate-x-1/2 -translate-y-1/2 rounded-full outline-none transition",
              "focus-visible:ring-2 focus-visible:ring-sky-400/60",
              selected ? "scale-125" : "hover:scale-110"
            )}
            style={{
              left: `${point.positionPercent}%`,
              top: CHART_TOP + yRatio * chartHeight,
            }}
            aria-pressed={selected}
            aria-label={`WHOOP recovery ${point.snapshot.recovery}% on ${point.dateKey}`}
          >
            <span
              className={cn(
                "block h-2.5 w-2.5 rounded-full border-2 border-sky-300/90 bg-sky-500/50 shadow-[0_0_8px_rgba(56,189,248,0.35)]",
                selected && "border-sky-100 bg-sky-400"
              )}
            />
          </button>
        );
      })}
    </div>
  );
}
