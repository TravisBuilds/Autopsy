"use client";

import Link from "next/link";
import { Activity, Heart, Moon, Watch, Zap } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { formatTimelineDate, normalizeSessionDate } from "@/lib/biomarkers/dates";
import { formatWhoopNumber, recoveryTone } from "@/lib/whoop/format";
import { cn } from "@/lib/utils";
import type { WearableSnapshot } from "@/types/health";

interface RecoveryDetailCardProps {
  snapshot: WearableSnapshot | null;
  demo?: boolean;
}

export function RecoveryDetailCard({ snapshot, demo }: RecoveryDetailCardProps) {
  if (!snapshot) {
    return (
      <div className="rounded-xl border border-dashed border-white/10 px-6 py-12 text-center text-sm text-muted-foreground">
        Hover or click a sky recovery point on the band to inspect a day.{" "}
        <Link href="/wearables" className="text-sky-400 hover:underline">
          Open wearables
        </Link>
        .
      </div>
    );
  }

  const dateKey = normalizeSessionDate(snapshot.date);

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={dateKey}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0 }}
        className="rounded-xl border border-sky-500/20 bg-sky-500/5 p-5"
      >
        <div className="flex gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-sky-500/15">
            <Watch className="h-5 w-5 text-sky-300" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[10px] uppercase tracking-wider text-sky-300/80">
              WHOOP recovery{demo ? " · demo" : ""}
            </p>
            <h3 className="text-lg font-medium">{formatTimelineDate(dateKey)}</h3>
            <p className={cn("mt-1 font-mono text-3xl font-light tabular-nums", recoveryTone(snapshot.recovery))}>
              {snapshot.recovery}
              <span className="ml-1 text-sm text-muted-foreground">%</span>
            </p>

            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Metric icon={Zap} label="Strain" value={formatWhoopNumber(snapshot.strain, { digits: 1, hideZero: true })} />
              <Metric
                icon={Heart}
                label="HRV"
                value={formatWhoopNumber(snapshot.hrv, { hideZero: true, suffix: " ms" })}
              />
              <Metric
                icon={Activity}
                label="Resting HR"
                value={formatWhoopNumber(snapshot.restingHr, { hideZero: true, suffix: " bpm" })}
              />
              <Metric
                icon={Moon}
                label="Sleep"
                value={formatWhoopNumber(snapshot.sleepScore, { hideZero: true, suffix: "%" })}
              />
            </div>

            <p className="mt-4 text-[10px] leading-relaxed text-muted-foreground">
              Alignment with lab panels and interventions is for longitudinal context only —
              correlation ≠ causation.
            </p>

            <Link href="/wearables" className="mt-3 inline-block text-xs text-sky-400 hover:underline">
              Full WHOOP history →
            </Link>
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}

function Metric({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Zap;
  label: string;
  value: string;
}) {
  return (
    <div>
      <Icon className="mb-1 h-3.5 w-3.5 text-sky-400/80" />
      <p className="text-[10px] text-muted-foreground">{label}</p>
      <p className="font-mono text-sm tabular-nums">{value}</p>
    </div>
  );
}
