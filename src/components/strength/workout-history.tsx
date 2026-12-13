import Link from "next/link";
import { ChevronDown, Clock, Trophy } from "lucide-react";
import type { LoggedSet, SessionRow } from "@/lib/data/strength";
import { t } from "@/lib/i18n/sr";
import { formatDate, formatNumber } from "@/lib/utils/format";
import { formatDuration } from "@/lib/utils/running";
import { estimateOneRepMax, totalVolume } from "@/lib/utils/training";
import { cn } from "@/lib/utils/cn";

/** Past workouts, newest first, each opening to every exercise and set (Hevy-style log). */
export function WorkoutHistory({ sessions, sets, names, hrefFor }: {
  sessions: SessionRow[]; sets: LoggedSet[]; names: Map<string, string> | Record<string, string>; hrefFor?: (s: SessionRow) => string | null;
}) {
  const nameOf = (id: string) => (names instanceof Map ? names.get(id) : names[id]) ?? "–";
  const done = sessions.filter((s) => s.status === "completed");
  if (!done.length) return <p className="text-sm text-muted">{t.workout.noHistory}</p>;
  // Best estimated max per exercise across the shown history, to flag the set that set it.
  const best = new Map<string, number>();
  for (const x of sets) {
    if (!x.is_completed || x.set_type === "warmup") continue;
    const e = estimateOneRepMax(x.weight_kg, x.reps);
    if (e != null && e > (best.get(x.exercise_id) ?? 0)) best.set(x.exercise_id, e);
  }
  const flagged = new Set<string>();
  return (
    <ul className="-mx-2 grid gap-1 [&>*]:min-w-0">
      {done.map((s) => {
        const ss = sets.filter((x) => x.session_id === s.id && x.is_completed);
        const vol = totalVolume(ss);
        const dur = s.started_at && s.finished_at ? Math.round((Date.parse(s.finished_at) - Date.parse(s.started_at)) / 1000) : null;
        const byEx = new Map<number, LoggedSet[]>();
        for (const x of ss) byEx.set(x.exercise_position, [...(byEx.get(x.exercise_position) ?? []), x]);
        const href = hrefFor?.(s);
        return (
          <li key={s.id}>
            <details className="group/h rounded-[14px] transition-colors open:bg-subtle/60">
              <summary className="row-hover flex cursor-pointer list-none items-center gap-3 rounded-[14px] px-2 py-2.5 [&::-webkit-details-marker]:hidden">
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{s.name}</span>
                  <span className="flex flex-wrap items-center gap-x-2 text-xs text-muted">
                    <span>{formatDate(s.performed_on)}</span>
                    <span>{ss.filter((x) => x.set_type !== "warmup").length} {t.workout.sets}</span>
                    {dur != null && dur > 0 && dur < 6 * 3600 && <span className="inline-flex items-center gap-1"><Clock className="size-3" />{formatDuration(dur)}</span>}
                  </span>
                </span>
                {vol > 0 && <span className="shrink-0 text-sm font-semibold tabular">{formatNumber(vol, 0)} kg</span>}
                <ChevronDown className="size-4 shrink-0 text-muted transition-transform duration-200 group-open/h:rotate-180" />
              </summary>
              <div className="grid gap-2.5 px-2 pb-3 pt-1">
                {[...byEx.entries()].sort((a, b) => a[0] - b[0]).map(([pos, list]) => (
                  <div key={pos} className="min-w-0">
                    <div className="truncate text-sm font-semibold text-accent">{nameOf(list[0].exercise_id)}</div>
                    <div className="mt-1 flex flex-wrap gap-1.5">
                      {list.sort((a, b) => a.position - b.position).map((x, i) => {
                        const e = x.set_type === "warmup" ? null : estimateOneRepMax(x.weight_kg, x.reps);
                        const top = e != null && e === best.get(x.exercise_id) && !flagged.has(x.exercise_id);
                        if (top) flagged.add(x.exercise_id);
                        return (
                          <span key={i} className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs tabular", x.set_type === "warmup" ? "bg-surface text-muted" : top ? "bg-accent-soft font-semibold text-accent" : "bg-surface text-ink-2")}>
                            {top && <Trophy className="size-3" />}
                            {x.set_type === "warmup" ? "W " : x.set_type === "dropset" ? "D " : ""}{x.weight_kg != null ? formatNumber(x.weight_kg, 2) : "–"} × {x.reps ?? "–"}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                ))}
                {s.notes && <p className="rounded-[12px] bg-surface px-3 py-2 text-xs text-ink-2">{s.notes}</p>}
                {href && <Link href={href} className="justify-self-start text-xs font-semibold text-accent">{t.workout.openWorkout}</Link>}
              </div>
            </details>
          </li>
        );
      })}
    </ul>
  );
}
