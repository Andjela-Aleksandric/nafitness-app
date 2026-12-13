import { estimateOneRepMax } from "@/lib/utils/training";
import { addDays, daysBetween } from "@/lib/utils/format";
import { weekStart } from "@/lib/utils/periods";

/** A quarter is a 91-day (13-week) block counted from the client's start date. */
export const QUARTER_DAYS = 91;

export interface QuarterBounds { index: number; current: number; start: string; end: string }

export function quarterBounds(startDate: string, today: string, index?: number): QuarterBounds {
  const current = Math.max(0, Math.floor(daysBetween(startDate, today) / QUARTER_DAYS));
  const i = index == null || !Number.isFinite(index) ? current : Math.max(0, Math.min(current, Math.trunc(index)));
  const start = addDays(startDate, i * QUARTER_DAYS);
  return { index: i, current, start, end: addDays(start, QUARTER_DAYS - 1) };
}

export interface QuarterInput {
  start: string; end: string; today: string;
  sessions: { performed_on: string }[];
  sets: { performed_on: string; exercise_id: string; reps: number | null; weight_kg: number | null; set_type: string; is_completed: boolean }[];
  runs: { performed_on: string; distance_m: number; duration_s: number }[];
  checkinsSent: number;
  foodDays: number;
  measurements: { measured_on: string; weight_kg: number | null; waist_cm: number | null }[];
}

export interface QuarterReport {
  start: string; end: string; closed: boolean;
  /** Weeks of the quarter that have started so far (1..13). */
  weeks: number;
  activeWeeks: number; zeroWeeks: number; bestStreak: number;
  /** activeWeeks / weeks, 0..1 */
  consistency: number;
  strengthSessions: number; runs: number; km: number; runHours: number;
  gains: { exercise_id: string; from: number; to: number; pct: number }[];
  checkinsSent: number; checkinsExpected: number;
  foodDays: number;
  waist: { from: number; to: number } | null;
  weight: { from: number; to: number } | null;
}

const inRange = (d: string, a: string, b: string) => d >= a && d <= b;
const round1 = (v: number) => Math.round(v * 10) / 10;

export function computeQuarter(q: QuarterInput): QuarterReport {
  const last = q.today < q.end ? q.today : q.end;
  const closed = q.today > q.end;
  const sessions = q.sessions.filter((s) => inRange(s.performed_on, q.start, last));
  const runs = q.runs.filter((r) => inRange(r.performed_on, q.start, last));

  // Weeks counted from the quarter start (not calendar weeks), so every quarter has exactly 13.
  const weeks = Math.min(13, Math.floor(daysBetween(q.start, last) / 7) + 1);
  const weekOf = (d: string) => Math.floor(daysBetween(q.start, d) / 7);
  const active = new Set([...sessions, ...runs].map((x) => weekOf(x.performed_on)));
  // The week in progress only counts as missed once it is over.
  const countedWeeks = closed || daysBetween(q.start, last) % 7 === 6 ? weeks : weeks - 1;
  let zeroWeeks = 0, streak = 0, bestStreak = 0;
  for (let w = 0; w < weeks; w++) {
    if (active.has(w)) { streak++; bestStreak = Math.max(bestStreak, streak); }
    else { if (w < countedWeeks) zeroWeeks++; streak = 0; }
  }
  const activeWeeks = active.size;
  const consistency = Math.min(1, activeWeeks / Math.max(1, countedWeeks || 1));

  // Strength: best e1RM in the first and last third of what she logged this quarter, per exercise.
  const byEx = new Map<string, { date: string; e1: number }[]>();
  for (const s of q.sets) {
    if (!s.is_completed || s.set_type === "warmup" || !inRange(s.performed_on, q.start, last)) continue;
    const e1 = estimateOneRepMax(s.weight_kg, s.reps);
    if (e1 == null) continue;
    const list = byEx.get(s.exercise_id) ?? [];
    list.push({ date: s.performed_on, e1 });
    byEx.set(s.exercise_id, list);
  }
  const gains: QuarterReport["gains"] = [];
  for (const [exercise_id, list] of byEx) {
    const dates = [...new Set(list.map((x) => x.date))].sort();
    if (dates.length < 2) continue;
    const cut = Math.max(1, Math.floor(dates.length / 3));
    const early = new Set(dates.slice(0, cut)), late = new Set(dates.slice(-cut));
    const from = Math.max(...list.filter((x) => early.has(x.date)).map((x) => x.e1));
    const to = Math.max(...list.filter((x) => late.has(x.date)).map((x) => x.e1));
    if (from > 0) gains.push({ exercise_id, from: round1(from), to: round1(to), pct: Math.round(((to - from) / from) * 100) });
  }
  gains.sort((a, b) => b.pct - a.pct);

  const ms = q.measurements.filter((m) => inRange(m.measured_on, q.start, last)).sort((a, b) => a.measured_on.localeCompare(b.measured_on));
  const pair = (key: "waist_cm" | "weight_kg") => {
    const v = ms.filter((m) => m[key] != null).map((m) => Number(m[key]));
    return v.length >= 2 ? { from: v[0], to: v[v.length - 1] } : null;
  };

  return {
    start: q.start, end: q.end, closed, weeks, activeWeeks, zeroWeeks, bestStreak, consistency,
    strengthSessions: sessions.length,
    runs: runs.length,
    km: round1(runs.reduce((a, r) => a + r.distance_m, 0) / 1000),
    runHours: round1(runs.reduce((a, r) => a + r.duration_s, 0) / 3600),
    gains,
    checkinsSent: q.checkinsSent,
    checkinsExpected: Math.max(q.checkinsSent, countedWeeks),
    foodDays: q.foodDays,
    waist: pair("waist_cm"), weight: pair("weight_kg"),
  };
}

/** Monday of the week a quarter starts in; check-ins are tied to calendar weeks. */
export const quarterCheckinFrom = (start: string) => weekStart(start);
