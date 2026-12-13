// Weight suggestions for the program builder, based on what the client has actually lifted.
// Pure functions so they can be unit tested and run on the server or in the browser.

export interface PastSet { reps: number | null; weight_kg: number | null }
export interface PastSession { date: string; sets: PastSet[] }
/** Newest session first, only completed working and drop sets. */
export type ExerciseLog = Record<string, PastSession[]>;

export interface SetTarget { reps_min: number | null; reps_max: number | null; rir: number | null; rpe: number | null }
export type SuggestReason = "up" | "same" | "down" | "e1rm";
export interface Suggestion { weight: number; reason: SuggestReason; e1rm: number }

export interface SessionLike { id: string; performed_on: string; status: string }
export interface SetLike { session_id: string; exercise_id: string; set_type: string; reps: number | null; weight_kg: number | null; is_completed: boolean; is_skipped: boolean }

const DEFAULT_REPS = 8;
const DEFAULT_RIR = 2;

/** Groups logged sets per exercise, newest session first, at most `keep` sessions each. */
export function buildExerciseLog(sessions: SessionLike[], sets: SetLike[], keep = 4): ExerciseLog {
  const date = new Map(sessions.filter((s) => s.status === "completed").map((s) => [s.id, s.performed_on]));
  const bySession = new Map<string, Map<string, PastSet[]>>();
  for (const s of sets) {
    if (!date.has(s.session_id) || !s.is_completed || s.is_skipped || s.set_type === "warmup") continue;
    const ex = bySession.get(s.exercise_id) ?? new Map<string, PastSet[]>();
    const list = ex.get(s.session_id) ?? [];
    list.push({ reps: s.reps, weight_kg: s.weight_kg });
    ex.set(s.session_id, list);
    bySession.set(s.exercise_id, ex);
  }
  const out: ExerciseLog = {};
  for (const [exerciseId, m] of bySession) {
    out[exerciseId] = [...m.entries()]
      .map(([sid, xs]) => ({ date: date.get(sid)!, sets: xs }))
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, keep);
  }
  return out;
}

/** Target reps for one set: the top of the range, else the bottom, else 8. */
export function targetReps(t: SetTarget): number {
  return t.reps_max ?? t.reps_min ?? DEFAULT_REPS;
}

/** Reps in reserve for one set: RIR, else 10 - RPE, else 2. */
export function targetRir(t: SetTarget): number {
  if (t.rir != null) return t.rir;
  if (t.rpe != null) return Math.max(0, 10 - t.rpe);
  return DEFAULT_RIR;
}

export function roundTo(weight: number, step: number): number {
  if (step <= 0) return Math.round(weight * 100) / 100;
  return Math.round(Math.round(weight / step) * step * 100) / 100;
}

/** Epley with reps in reserve: the reps the set was "worth" if taken to failure. */
export function setE1RM(weight: number | null, reps: number | null, rir = 0): number | null {
  if (!weight || !reps || weight <= 0 || reps <= 0 || reps > 15) return null;
  const total = reps + rir;
  return total <= 1 ? weight : weight * (1 + total / 30);
}

/** Best estimated 1RM over the last `sessions` sessions. */
export function recentE1RM(log: PastSession[] | undefined, sessions = 3): number | null {
  let best: number | null = null;
  for (const s of (log ?? []).slice(0, sessions)) {
    for (const x of s.sets) {
      const e = setE1RM(x.weight_kg, x.reps);
      if (e != null && (best == null || e > best)) best = e;
    }
  }
  return best == null ? null : Math.round(best * 10) / 10;
}

/** Weight for a target of reps and RIR from an estimated 1RM. */
export function weightFromE1RM(e1rm: number, t: SetTarget, step: number): number {
  return roundTo(e1rm / (1 + (targetReps(t) + targetRir(t)) / 30), step);
}

/**
 * Double progression from the last session of this exercise:
 * every top set reached the top of the rep range → add one step,
 * a set fell clearly short of the range → take one step off, otherwise keep the weight.
 * When the rep range is far from what was done last time, the estimated 1RM decides instead.
 */
export function suggestWeight(log: PastSession[] | undefined, t: SetTarget, opts: { increment: number }): Suggestion | null {
  const last = log?.[0];
  const e1rm = recentE1RM(log);
  if (!last || e1rm == null) return null;
  const loaded = last.sets.filter((s) => s.weight_kg != null && s.weight_kg > 0 && s.reps != null && s.reps > 0);
  if (!loaded.length) return null;
  const step = opts.increment;
  const top = Math.max(...loaded.map((s) => s.weight_kg!));
  const topSets = loaded.filter((s) => s.weight_kg === top);
  const avgReps = topSets.reduce((a, s) => a + s.reps!, 0) / topSets.length;
  const lo = t.reps_min ?? t.reps_max ?? DEFAULT_REPS;
  const hi = t.reps_max ?? t.reps_min ?? DEFAULT_REPS;

  if (avgReps < lo - 3 || avgReps > hi + 3) {
    return { weight: weightFromE1RM(e1rm, t, step), reason: "e1rm", e1rm };
  }
  if (topSets.every((s) => s.reps! >= hi)) return { weight: roundTo(top + step, 0), reason: "up", e1rm };
  if (topSets.some((s) => s.reps! < lo - 1)) return { weight: Math.max(0, roundTo(top - step, 0)), reason: "down", e1rm };
  return { weight: top, reason: "same", e1rm };
}

/**
 * Weights for every set of one exercise. Working sets that share the first working set's target
 * get the same weight; sets with another target are scaled through the estimated 1RM.
 * Warm-up and drop sets are left alone (null).
 */
export function suggestSets(
  log: PastSession[] | undefined,
  sets: (SetTarget & { set_type: string })[],
  opts: { mode: "progression" | "percent"; increment: number; percent?: number; factor?: number },
): (Suggestion | null)[] {
  const first = sets.find((s) => s.set_type === "working");
  if (!first) return sets.map(() => null);
  const e1rm = recentE1RM(log);
  if (e1rm == null) return sets.map(() => null);
  const factor = opts.factor ?? 1;
  const step = opts.increment;

  if (opts.mode === "percent") {
    const w = roundTo(e1rm * ((opts.percent ?? 75) / 100) * factor, step);
    return sets.map((s) => (s.set_type === "working" ? { weight: w, reason: "e1rm" as const, e1rm } : null));
  }

  const base = suggestWeight(log, first, opts);
  if (!base) return sets.map(() => null);
  // The 1RM this suggestion implies for the first set's target, used to scale sets with other targets.
  const implied = base.weight * (1 + (targetReps(first) + targetRir(first)) / 30);
  return sets.map((s) => {
    if (s.set_type !== "working") return null;
    const same = targetReps(s) === targetReps(first) && targetRir(s) === targetRir(first);
    const w = same ? base.weight : weightFromE1RM(implied, s, step);
    return { ...base, weight: factor === 1 ? w : roundTo(w * factor, step) };
  });
}
