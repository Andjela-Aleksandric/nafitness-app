import "server-only";
import { createClient } from "@/lib/supabase/server";
import { todayISO } from "@/lib/utils/format";
import { weekStart } from "@/lib/utils/periods";
import { computeQuarter, quarterBounds, type QuarterBounds, type QuarterReport } from "@/lib/goals/quarter";
import type { Race } from "@/lib/goals/race";
import { getSessionSets, listSessions } from "./strength";
import { listActivities } from "./running";

export interface Trip { id: string; client_id: string; starts_on: string; ends_on: string; place: string | null; has_gym: boolean; notes: string | null }

// These tables arrive with migration 15. Until it runs, the features stay hidden instead of failing the page.
export async function listRaces(clientId: string): Promise<Race[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("client_races").select("id, client_id, name, race_on, kind, distance_m, goal_time_s, result_time_s, notes, created_at").eq("client_id", clientId).order("race_on");
  return error ? [] : (data ?? []) as Race[];
}

export async function listTrips(clientId: string): Promise<Trip[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("client_trips").select("id, client_id, starts_on, ends_on, place, has_gym, notes").eq("client_id", clientId).order("starts_on");
  return error ? [] : (data ?? []) as Trip[];
}

/** The trip she is on today, else the next one that starts within a week. */
export function currentTrip(trips: Trip[], today = todayISO()): { trip: Trip; active: boolean } | null {
  const active = trips.find((t) => t.starts_on <= today && t.ends_on >= today);
  if (active) return { trip: active, active: true };
  const soon = trips.filter((t) => t.starts_on > today).sort((a, b) => a.starts_on.localeCompare(b.starts_on))[0];
  if (soon && Date.parse(soon.starts_on) - Date.parse(today) <= 7 * 86400000) return { trip: soon, active: false };
  return null;
}

/** Trips of all clients that touch the given range, for the coach dashboard. */
export async function listTripsInRange(from: string, to: string): Promise<(Trip & { client_name: string })[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("client_trips").select("id, client_id, starts_on, ends_on, place, has_gym, notes, clients(full_name, status)").lte("starts_on", to).gte("ends_on", from).order("starts_on");
  if (error) return [];
  return (data ?? []).filter((r) => {
    const c = r.clients as unknown as { status: string } | null;
    return c && c.status !== "archived";
  }).map(({ clients, ...r }) => ({ ...(r as Trip), client_name: (clients as unknown as { full_name: string }).full_name }));
}

export interface QuarterView {
  bounds: QuarterBounds;
  report: QuarterReport;
  exerciseNames: Record<string, string>;
  review: { coach_note: string | null; goals: string | null } | null;
  available: boolean;
}

export async function getQuarterView(clientId: string, startDate: string, index?: number): Promise<QuarterView> {
  const today = todayISO();
  const bounds = quarterBounds(startDate, today, index);
  const supabase = await createClient();
  const [sessions, runs, checkins, food, measurements, review] = await Promise.all([
    listSessions(clientId, { since: bounds.start }),
    listActivities(clientId, 600),
    supabase.from("questionnaire_submissions").select("period_start").eq("client_id", clientId).eq("kind", "checkin").neq("status", "draft").gte("period_start", weekStart(bounds.start)).lte("period_start", bounds.end),
    supabase.from("food_log_entries").select("logged_on").eq("client_id", clientId).eq("planned", false).gte("logged_on", bounds.start).lte("logged_on", bounds.end),
    supabase.from("body_measurements").select("measured_on, weight_kg, waist_cm").eq("client_id", clientId).gte("measured_on", bounds.start).lte("measured_on", bounds.end),
    supabase.from("quarter_reviews").select("coach_note, goals").eq("client_id", clientId).eq("quarter_start", bounds.start).maybeSingle(),
  ]);
  const done = sessions.filter((s) => s.status === "completed" && s.performed_on <= bounds.end);
  const sets = await getSessionSets(done.map((s) => s.id));
  const dateOf = new Map(done.map((s) => [s.id, s.performed_on]));
  const report = computeQuarter({
    start: bounds.start, end: bounds.end, today,
    sessions: done,
    sets: sets.map((s) => ({ ...s, performed_on: dateOf.get(s.session_id)! })),
    runs,
    checkinsSent: new Set((checkins.data ?? []).map((c) => c.period_start as string)).size,
    foodDays: new Set((food.data ?? []).map((f) => f.logged_on as string)).size,
    measurements: (measurements.data ?? []).map((m) => ({ measured_on: m.measured_on as string, weight_kg: m.weight_kg == null ? null : Number(m.weight_kg), waist_cm: m.waist_cm == null ? null : Number(m.waist_cm) })),
  });
  const ids = report.gains.slice(0, 5).map((x) => x.exercise_id);
  const { data: ex } = ids.length ? await supabase.from("exercises").select("id, name").in("id", ids) : { data: [] };
  return {
    bounds, report,
    exerciseNames: Object.fromEntries((ex ?? []).map((e) => [e.id as string, e.name as string])),
    review: review.error ? null : (review.data as QuarterView["review"]) ?? null,
    available: !review.error,
  };
}
