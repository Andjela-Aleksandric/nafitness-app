"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getViewer } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { type ActionResult, dbError, fail } from "@/lib/actions";
import { t } from "@/lib/i18n/sr";
import { g } from "@/lib/i18n/goals";
import { daysBetween, parseDecimal } from "@/lib/utils/format";
import { parseDuration } from "@/lib/utils/running";

const uuid = z.string().uuid();
const isDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v);
const text = (fd: FormData, key: string, max: number) => String(fd.get(key) ?? "").trim().slice(0, max) || null;

/** Client for her own race; coach for any client. RLS decides. */
export async function saveRaceAction(_: unknown, fd: FormData): Promise<ActionResult> {
  if (!(await getViewer())) return fail(t.errors.forbidden);
  const clientId = uuid.safeParse(fd.get("client_id"));
  if (!clientId.success) return fail();
  const errors: Record<string, string> = {};
  const name = text(fd, "name", 120);
  const raceOn = String(fd.get("race_on") ?? "");
  const kind = String(fd.get("kind") ?? "run");
  if (!name) errors.name = t.validation.required;
  if (!isDate(raceOn)) errors.race_on = t.validation.date;
  if (!["run", "hyrox", "other"].includes(kind)) errors.kind = t.validation.required;
  const rawKm = fd.get("distance_km");
  const km = rawKm ? parseDecimal(rawKm) : null;
  if (rawKm && (km == null || km < 0.1 || km > 400)) errors.distance_km = t.validation.range(0.1, 400);
  const goal = text(fd, "goal_time", 12);
  const goalS = goal ? parseDuration(goal) : null;
  if (goal && (goalS == null || goalS < 60 || goalS > 172800)) errors.goal_time = g.race.goalTimeHelp;
  const result = text(fd, "result_time", 12);
  const resultS = result ? parseDuration(result) : null;
  if (result && (resultS == null || resultS < 60 || resultS > 172800)) errors.result_time = g.race.goalTimeHelp;
  if (Object.keys(errors).length) return fail(t.errors.saveFailed, errors);
  const row = {
    client_id: clientId.data, name, race_on: raceOn, kind,
    distance_m: km != null ? Math.round(km * 1000) : null, goal_time_s: goalS, result_time_s: resultS, notes: text(fd, "notes", 1000),
  };
  const supabase = await createClient();
  const id = uuid.safeParse(fd.get("id"));
  const { error } = id.success ? await supabase.from("client_races").update(row).eq("id", id.data) : await supabase.from("client_races").insert(row);
  if (error) return dbError(error, "save race");
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function deleteRaceAction(id: string): Promise<ActionResult> {
  if (!(await getViewer())) return fail(t.errors.forbidden);
  if (!uuid.safeParse(id).success) return fail();
  const supabase = await createClient();
  const { error } = await supabase.from("client_races").delete().eq("id", id);
  if (error) return dbError(error, "delete race");
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function saveTripAction(_: unknown, fd: FormData): Promise<ActionResult> {
  if (!(await getViewer())) return fail(t.errors.forbidden);
  const clientId = uuid.safeParse(fd.get("client_id"));
  if (!clientId.success) return fail();
  const from = String(fd.get("starts_on") ?? ""), to = String(fd.get("ends_on") ?? "");
  const errors: Record<string, string> = {};
  if (!isDate(from)) errors.starts_on = t.validation.date;
  if (!isDate(to)) errors.ends_on = t.validation.date;
  else if (isDate(from) && (to < from || daysBetween(from, to) > 90)) errors.ends_on = g.trip.dates;
  if (Object.keys(errors).length) return fail(t.errors.saveFailed, errors);
  const row = { client_id: clientId.data, starts_on: from, ends_on: to, place: text(fd, "place", 120), has_gym: fd.get("has_gym") === "on", notes: text(fd, "notes", 1000) };
  const supabase = await createClient();
  const id = uuid.safeParse(fd.get("id"));
  const { error } = id.success ? await supabase.from("client_trips").update(row).eq("id", id.data) : await supabase.from("client_trips").insert(row);
  if (error) return dbError(error, "save trip");
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function deleteTripAction(id: string): Promise<ActionResult> {
  if (!(await getViewer())) return fail(t.errors.forbidden);
  if (!uuid.safeParse(id).success) return fail();
  const supabase = await createClient();
  const { error } = await supabase.from("client_trips").delete().eq("id", id);
  if (error) return dbError(error, "delete trip");
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function saveQuarterReviewAction(_: unknown, fd: FormData): Promise<ActionResult> {
  const viewer = await getViewer();
  if (!viewer || viewer.role !== "coach") return fail(t.errors.forbidden);
  const clientId = uuid.safeParse(fd.get("client_id"));
  const start = String(fd.get("quarter_start") ?? "");
  if (!clientId.success || !isDate(start)) return fail();
  const supabase = await createClient();
  const { error } = await supabase.from("quarter_reviews").upsert({
    client_id: clientId.data, quarter_start: start,
    coach_note: text(fd, "coach_note", 3000), goals: text(fd, "goals", 3000), updated_by: viewer.userId,
  });
  if (error) return dbError(error, "save quarter review");
  revalidatePath("/", "layout");
  return { ok: true };
}
