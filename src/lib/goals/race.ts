import { addDays, daysBetween } from "@/lib/utils/format";

export type RaceKind = "run" | "hyrox" | "other";
export interface Race {
  id: string; client_id: string; name: string; race_on: string; kind: RaceKind;
  distance_m: number | null; goal_time_s: number | null; result_time_s: number | null; notes: string | null; created_at: string;
}

export type RacePhase = "base" | "build" | "specific" | "taper" | "raceDay" | "recovery" | "done";

/** Training phase from the days left until the race (negative = race is behind her). */
export function racePhase(daysLeft: number): RacePhase {
  if (daysLeft < -14) return "done";
  if (daysLeft < 0) return "recovery";
  if (daysLeft === 0) return "raceDay";
  if (daysLeft <= 10) return "taper";
  if (daysLeft <= 35) return "specific";
  if (daysLeft <= 84) return "build";
  return "base";
}

export interface RaceStatus {
  daysLeft: number; weeksLeft: number; phase: RacePhase;
  /** 0..1 of the road from when the race was entered to race day. */
  progress: number;
}

export function raceStatus(race: Pick<Race, "race_on" | "created_at">, today: string): RaceStatus {
  const daysLeft = daysBetween(today, race.race_on);
  const entered = race.created_at.slice(0, 10);
  const total = Math.max(1, daysBetween(entered, race.race_on));
  const progress = Math.max(0, Math.min(1, 1 - daysLeft / total));
  return { daysLeft, weeksLeft: Math.max(0, Math.ceil(daysLeft / 7)), phase: racePhase(daysLeft), progress };
}

/** The race that matters now: the nearest one ahead, else the one just run (recovery window). */
export function currentRace<T extends Pick<Race, "race_on">>(races: T[], today: string): T | null {
  const ahead = races.filter((r) => r.race_on >= today).sort((a, b) => a.race_on.localeCompare(b.race_on));
  if (ahead[0]) return ahead[0];
  const recent = races.filter((r) => r.race_on >= addDays(today, -14)).sort((a, b) => b.race_on.localeCompare(a.race_on));
  return recent[0] ?? null;
}

export interface RunEffort { performed_on: string; distance_m: number; duration_s: number }

/**
 * Race time estimate from her own runs (Riegel, exponent 1.06): the best effort of at least 3 km
 * in the last 8 weeks, scaled to the race distance. Efforts shorter than a fifth of the race are
 * too far off to scale. Returns null when there is nothing honest to say.
 */
export function predictRaceTime(runs: RunEffort[], distanceM: number, today: string): { seconds: number; from: RunEffort } | null {
  if (!(distanceM > 0)) return null;
  const since = addDays(today, -56);
  const minD = Math.max(3000, distanceM / 5);
  let best: { seconds: number; from: RunEffort } | null = null;
  for (const r of runs) {
    if (r.performed_on < since || r.performed_on > today || r.distance_m < minD || r.duration_s <= 0) continue;
    const pace = r.duration_s / (r.distance_m / 1000);
    if (pace < 150 || pace > 1200) continue; // GPS glitches or walks
    const seconds = Math.round(r.duration_s * Math.pow(distanceM / r.distance_m, 1.06));
    if (!best || seconds < best.seconds) best = { seconds, from: r };
  }
  return best;
}
