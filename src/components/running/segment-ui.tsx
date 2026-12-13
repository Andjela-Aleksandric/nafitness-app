"use client";
import { useState } from "react";
import { ArrowDown, ArrowUp, ChevronDown, X } from "lucide-react";
import type { RSegment, SegmentType, Zone } from "@/lib/running/types";
import { formatEffort, formatPaceRange, formatTarget, workoutProfile } from "@/lib/running/describe";
import { t } from "@/lib/i18n/sr";
import { cn } from "@/lib/utils/cn";
import { formatDuration } from "@/lib/utils/running";
import { NativeSelect } from "@/components/ui/input";
import { Segmented } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { NumCell } from "@/components/strength/num-cell";
import { TimeCell } from "./time-cell";

const R = t.running;
export const segColor: Record<SegmentType, string> = {
  warmup: "var(--color-copper)", main: "var(--color-ink)", interval: "var(--color-accent)", recovery: "var(--color-line-strong)", cooldown: "var(--color-copper-ink)",
};
const ZONE_SUGGESTIONS = ["Zona 1", "Zona 2", "niža Zona 2", "viša Zona 2", "Zona 3", "Zona 4", "Zona 5"];

/** Intensity profile of a run, like the workout graph in running apps: width is time, height is effort. */
export function WorkoutProfile({ segments, className, height = 44 }: { segments: RSegment[]; className?: string; height?: number }) {
  const blocks = workoutProfile(segments);
  const total = blocks.reduce((a, b) => a + b.seconds, 0);
  if (!total) return null;
  return (
    <div className={cn("flex items-end gap-[2px] overflow-hidden rounded-[10px]", className)} style={{ height }} aria-hidden>
      {blocks.map((b, i) => (
        <span key={i} title={`${R.segmentTypes[b.type]} · ${b.label}`} className="block min-w-[3px] rounded-t-[4px] transition-[height] duration-300"
          style={{ flexGrow: b.seconds, flexBasis: 0, height: `${Math.max(18, b.effort * 10)}%`, background: segColor[b.type], opacity: b.type === "recovery" ? 0.55 : 0.9 }} />
      ))}
    </div>
  );
}

/** One line per part for the client's view: "10 min · Zona 2 · osećaj 3–4/10 · 6:00–6:30 min/km". */
export function SegmentLine({ s, whole }: { s: RSegment; whole?: boolean }) {
  const bits = [
    `${s.repeat_count > 1 ? `${s.repeat_count}× ` : ""}${formatTarget(s)}`,
    s.zone || "",
    formatEffort(s) ? `${R.effortShort} ${formatEffort(s)}` : "",
    formatPaceRange(s) ? `~${formatPaceRange(s)}` : "",
    s.hr_min || s.hr_max ? `${s.hr_min ?? ""}–${s.hr_max ?? ""} otk/min` : "",
    s.recovery_s ? `${R.recovery} ${formatDuration(s.recovery_s)}` : "",
  ].filter(Boolean);
  return (
    <li className="flex gap-2.5">
      <span className="mt-1.5 size-2 shrink-0 rounded-full" style={{ background: segColor[s.segment_type] }} />
      <span className="min-w-0">
        <span className="font-semibold">{whole ? R.wholeRun : R.segmentTypes[s.segment_type]}</span>
        <span className="text-ink-2"> · {bits.join(" · ")}</span>
        {s.instructions && <span className="block text-muted">{s.instructions}</span>}
      </span>
    </li>
  );
}

/** The fields of one part: time OR distance, then optional effort, zone and pace. Heart rate and a note sit under "More". */
export function SegmentFields({ seg, zones, onChange }: { seg: RSegment; zones: Zone[]; onChange: (p: Partial<RSegment>) => void }) {
  const [pref, setPref] = useState<"time" | "distance">(seg.distance_m ? "distance" : "time");
  const mode = seg.distance_m ? "distance" : seg.duration_s ? "time" : pref;
  const [more, setMore] = useState(!!(seg.hr_min || seg.hr_max || seg.instructions));
  const lbl = "grid min-w-0 gap-1 text-2xs font-semibold text-muted";
  const opt = <span className="font-normal text-faint"> ({R.optional})</span>;
  const listId = `zones-${seg.id}`;
  const interval = seg.segment_type === "interval" || seg.repeat_count > 1;
  const setZone = (v: string) => {
    const z = zones.find((x) => x.name.toLowerCase() === v.trim().toLowerCase());
    onChange({ zone: v || null, ...(z && !seg.pace_min_s_km && !seg.pace_max_s_km ? { pace_min_s_km: z.pace_min, pace_max_s_km: z.pace_max } : {}), ...(z && !seg.hr_min && !seg.hr_max ? { hr_min: z.hr_min, hr_max: z.hr_max } : {}) });
  };
  return (
    <div className="grid gap-3">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-[auto_minmax(0,140px)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.2fr)] sm:items-end">
        <div className={cn(lbl, "col-span-2 sm:col-span-1")}>{R.measureBy}
          <Segmented size="sm" value={mode} onChange={(m) => { setPref(m); onChange(m === "time" ? { distance_m: null } : { duration_s: null }); }}
            options={[{ value: "time", label: R.byTime }, { value: "distance", label: R.byKm }]} />
        </div>
        {mode === "time"
          ? <label className={lbl}>{R.minutesLabel}<TimeCell kind="duration" label={R.duration} value={seg.duration_s} min={1} max={36000} placeholder="10" onChange={(v) => onChange({ duration_s: v, distance_m: null })} className="h-10" /></label>
          : <label className={lbl}>{R.distanceKm}<NumCell label={R.distanceKm} value={seg.distance_m ? Math.round(seg.distance_m) / 1000 : null} min={0.05} max={100} step={0.05} onChange={(v) => onChange({ distance_m: v ? Math.round(v * 1000) : null, duration_s: null })} className="h-10" /></label>}
        <div className={lbl}><span>{R.effort}{opt}</span>
          <div className="flex items-center gap-1">
            <NativeSelect aria-label={R.effortFrom} value={seg.rpe_min ?? ""} onChange={(e) => onChange({ rpe_min: e.target.value ? Number(e.target.value) : null })} className="h-10 min-w-0 px-2 text-sm">
              <option value="">–</option>{Array.from({ length: 10 }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}
            </NativeSelect>
            <span className="text-faint">–</span>
            <NativeSelect aria-label={R.effortTo} value={seg.rpe_max ?? ""} onChange={(e) => onChange({ rpe_max: e.target.value ? Number(e.target.value) : null })} className="h-10 min-w-0 px-2 text-sm">
              <option value="">–</option>{Array.from({ length: 10 }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}
            </NativeSelect>
          </div>
        </div>
        <label className={lbl}><span>{R.zoneLabel}{opt}</span>
          <input list={listId} value={seg.zone ?? ""} maxLength={30} placeholder="Zona 2" onChange={(e) => setZone(e.target.value)}
            className="h-10 w-full min-w-0 rounded-[10px] border border-line bg-surface px-2.5 text-sm font-semibold outline-none focus:border-ink" />
          <datalist id={listId}>{[...zones.map((z) => z.name), ...ZONE_SUGGESTIONS].filter((v, i, a) => a.indexOf(v) === i).map((z) => <option key={z} value={z} />)}</datalist>
        </label>
        <label className={cn(lbl, "col-span-2 sm:col-span-1")}><span>{R.paceApprox}{opt}</span>
          <div className="flex items-center gap-1"><TimeCell kind="pace" label={R.paceFrom} value={seg.pace_min_s_km} min={120} max={1200} onChange={(v) => onChange({ pace_min_s_km: v })} className="h-10" /><span className="text-faint">–</span><TimeCell kind="pace" label={R.paceTo} value={seg.pace_max_s_km} min={120} max={1200} onChange={(v) => onChange({ pace_max_s_km: v })} className="h-10" /></div>
        </label>
      </div>
      {interval && (
        <div className="grid grid-cols-2 gap-3 sm:max-w-sm">
          <label className={lbl}>{R.repeat}<NumCell label={R.repeat} value={seg.repeat_count} min={1} max={50} integer onChange={(v) => onChange({ repeat_count: v ?? 1 })} className="h-10" /></label>
          <label className={lbl}>{R.recoveryBetween}<TimeCell kind="duration" label={R.recovery} value={seg.recovery_s} min={0} max={3600} placeholder="1:30" onChange={(v) => onChange({ recovery_s: v })} className="h-10" /></label>
        </div>
      )}
      <button type="button" onClick={() => setMore((m) => !m)} aria-expanded={more} className="inline-flex w-fit items-center gap-1 text-2xs font-semibold text-muted hover:text-ink">
        <ChevronDown className={cn("size-3.5 transition-transform duration-200", more && "rotate-180")} />{R.moreFields}
      </button>
      {more && (
        <div className="grid gap-3 sm:grid-cols-[minmax(0,200px)_1fr]">
          <label className={lbl}><span>{R.heartRate}{opt}</span>
            <div className="flex items-center gap-1"><NumCell label={`${R.heartRate} od`} value={seg.hr_min} min={40} max={230} integer onChange={(v) => onChange({ hr_min: v })} className="h-10" /><span className="text-faint">–</span><NumCell label={`${R.heartRate} do`} value={seg.hr_max} min={40} max={230} integer onChange={(v) => onChange({ hr_max: v })} className="h-10" /></div>
          </label>
          <label className={lbl}><span>{R.instructions}{opt}</span>
            <input value={seg.instructions ?? ""} maxLength={500} placeholder={R.instructionsPlaceholder} onChange={(e) => onChange({ instructions: e.target.value || null })} className="h-10 w-full rounded-[10px] border border-line bg-surface px-2.5 text-sm outline-none focus:border-ink" />
          </label>
        </div>
      )}
    </div>
  );
}

/** A part of a structured run, as a card with its colour, type and order controls. */
export function SegmentCard({ seg, zones, index, count, onChange, onMove, onRemove }: {
  seg: RSegment; zones: Zone[]; index: number; count: number; onChange: (p: Partial<RSegment>) => void; onMove: (dir: -1 | 1) => void; onRemove: () => void;
}) {
  return (
    <div className="relative overflow-hidden rounded-[16px] border border-line bg-surface p-3 pl-4 sm:p-4 sm:pl-5">
      <span className="absolute inset-y-0 left-0 w-1.5" style={{ background: segColor[seg.segment_type] }} aria-hidden />
      <div className="mb-3 flex items-center gap-2">
        <span className="grid size-6 shrink-0 place-items-center rounded-full bg-subtle text-2xs font-bold tabular">{index + 1}</span>
        <div className="w-40 min-w-0">
          <NativeSelect aria-label={R.part} value={seg.segment_type} onChange={(e) => onChange({ segment_type: e.target.value as SegmentType })} className="h-9 px-2.5 text-sm font-bold">
            {(Object.keys(R.segmentTypes) as SegmentType[]).map((k) => <option key={k} value={k}>{R.segmentTypes[k]}</option>)}
          </NativeSelect>
        </div>
        <span className="min-w-0 flex-1 truncate text-xs text-muted tabular">{[formatTarget(seg), seg.zone, formatEffort(seg) && `${R.effortShort} ${formatEffort(seg)}`].filter(Boolean).join(" · ")}</span>
        <Button variant="ghost" size="icon-sm" aria-label={t.strength.moveUp} disabled={index === 0} onClick={() => onMove(-1)}><ArrowUp /></Button>
        <Button variant="ghost" size="icon-sm" aria-label={t.strength.moveDown} disabled={index === count - 1} onClick={() => onMove(1)}><ArrowDown /></Button>
        <Button variant="ghost" size="icon-sm" aria-label={t.common.remove} onClick={onRemove}><X /></Button>
      </div>
      <SegmentFields seg={seg} zones={zones} onChange={onChange} />
    </div>
  );
}
