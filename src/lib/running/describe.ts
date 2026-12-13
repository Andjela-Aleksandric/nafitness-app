import { formatNumber } from "@/lib/utils/format";
import { formatDuration, formatPace } from "@/lib/utils/running";
import type { RSegment, SegmentType } from "./types";

export const formatTarget = (s: Pick<RSegment, "distance_m" | "duration_s">): string =>
  s.distance_m ? (s.distance_m >= 1000 ? `${formatNumber(s.distance_m / 1000, 2)} km` : `${s.distance_m} m`)
    : s.duration_s ? (s.duration_s % 60 === 0 && s.duration_s < 3600 ? `${s.duration_s / 60} min` : formatDuration(s.duration_s)) : "";

export const formatEffort = (s: Pick<RSegment, "rpe_min" | "rpe_max">): string => {
  const a = s.rpe_min ?? s.rpe_max, b = s.rpe_max ?? s.rpe_min;
  if (a == null || b == null) return "";
  return a === b ? `${a}/10` : `${a}–${b}/10`;
};

export const formatPaceRange = (s: Pick<RSegment, "pace_min_s_km" | "pace_max_s_km">): string => {
  if (!s.pace_min_s_km && !s.pace_max_s_km) return "";
  const a = s.pace_min_s_km ?? s.pace_max_s_km, b = s.pace_max_s_km ?? s.pace_min_s_km;
  return `${formatPace(a)}${b && b !== a ? `–${formatPace(b)}` : ""} min/km`;
};

/** Default effort for drawing the workout profile when the coach left it empty. */
const typeEffort: Record<SegmentType, number> = { warmup: 3, main: 5, interval: 8, recovery: 2, cooldown: 3 };

export interface ProfileBlock { type: SegmentType; seconds: number; effort: number; label: string }

/** Blocks for the workout profile bar: intervals are expanded with their recovery, widths are time. */
export function workoutProfile(segments: RSegment[]): ProfileBlock[] {
  const out: ProfileBlock[] = [];
  for (const s of segments) {
    const pace = s.pace_min_s_km && s.pace_max_s_km ? (s.pace_min_s_km + s.pace_max_s_km) / 2 : s.pace_min_s_km ?? s.pace_max_s_km ?? 390;
    const sec = s.duration_s ?? (s.distance_m ? (s.distance_m / 1000) * pace : 0);
    if (!sec) continue;
    const effort = s.rpe_max ?? s.rpe_min ?? typeEffort[s.segment_type];
    const reps = Math.max(1, s.repeat_count || 1);
    for (let i = 0; i < reps; i++) {
      out.push({ type: s.segment_type, seconds: sec, effort, label: formatTarget(s) });
      if (s.recovery_s && i < reps - 1) out.push({ type: "recovery", seconds: s.recovery_s, effort: 2, label: formatDuration(s.recovery_s) });
    }
  }
  return out;
}
