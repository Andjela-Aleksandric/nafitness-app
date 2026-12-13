import Link from "next/link";
import { ArrowUpRight, Flag } from "lucide-react";
import { g } from "@/lib/i18n/goals";
import { raceStatus, type Race } from "@/lib/goals/race";
import { formatDate, formatNumber } from "@/lib/utils/format";
import { formatDuration } from "@/lib/utils/running";
import { cn } from "@/lib/utils/cn";

const R = g.race;
const phaseOrder = ["base", "build", "specific", "taper"] as const;

/** Dark countdown card: days to the start, training phase, the road so far and her estimated time. */
export function RaceCountdown({ race, today, prediction, href, className }: {
  race: Race; today: string; prediction?: { seconds: number; km: number; date: string } | null; href?: string; className?: string;
}) {
  const s = raceStatus(race, today);
  const phase = R.phases[s.phase];
  const big = s.daysLeft > 0 ? String(s.daysLeft) : s.daysLeft === 0 ? "D" : "✓";
  const showRoad = s.daysLeft >= 0;
  const body = (
    <>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="eyebrow eyebrow-line text-3xs text-band-muted">{R.countdownEyebrow} · {R.kinds[race.kind]}</div>
          <h3 className="mt-2 truncate font-display text-2xl leading-tight sm:text-3xl">{race.name}</h3>
          <p className="mt-0.5 text-xs text-band-muted">
            {formatDate(race.race_on)}{race.distance_m ? ` · ${formatNumber(race.distance_m / 1000, 1)} km` : ""}
          </p>
        </div>
        {href ? <ArrowUpRight className="size-5 shrink-0 text-band-muted transition-all duration-200 group-hover/rc:-translate-y-0.5 group-hover/rc:translate-x-0.5 group-hover/rc:text-accent" /> : <Flag className="size-5 shrink-0 text-copper" />}
      </div>

      <div className="mt-5 flex items-end gap-3">
        <span className="font-display text-[clamp(3.25rem,18cqw,5rem)] leading-[0.85] tabular text-copper">{big}</span>
        <span className="pb-1 text-sm leading-tight text-band-muted">
          {s.daysLeft > 0 ? <>{R.daysLeft(s.daysLeft)}<br />{R.weeksLeft(s.weeksLeft)}</> : s.daysLeft === 0 ? R.today : R.after(-s.daysLeft)}
        </span>
      </div>

      {showRoad && (
        <div className="mt-5" aria-label={R.road}>
          <div className="relative h-1.5 rounded-full bg-band-line">
            <span className="absolute inset-y-0 left-0 rounded-full bg-copper transition-[width] duration-700" style={{ width: `${Math.round(s.progress * 100)}%` }} />
            <span className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-band bg-copper shadow-[0_0_0_3px_var(--color-band-2)]" style={{ left: `${Math.round(s.progress * 100)}%` }} />
          </div>
          <div className="mt-2 grid grid-cols-4 gap-1 text-[10px] uppercase tracking-[0.08em]">
            {phaseOrder.map((p) => (
              <span key={p} className={cn("truncate", p === s.phase || (s.phase === "raceDay" && p === "taper") ? "font-semibold text-copper" : "text-band-muted")}>{"short" in R.phases[p] ? (R.phases[p] as { short: string }).short : R.phases[p].name}</span>
            ))}
          </div>
        </div>
      )}

      <div className="mt-5 rounded-[16px] border border-band-line bg-band-2 p-3.5">
        <div className="eyebrow text-3xs text-copper">{R.phaseLabel}: {phase.name}</div>
        <p className="mt-1 text-sm leading-relaxed text-band-muted">{phase.text}</p>
      </div>

      {(prediction || race.goal_time_s || race.result_time_s) && (
        <div className="mt-3 grid grid-cols-2 gap-2.5">
          {race.result_time_s ? (
            <Stat label={R.result} value={formatDuration(race.result_time_s)} accent />
          ) : prediction ? (
            <Stat label={R.prediction} value={formatDuration(prediction.seconds)} hint={R.predictionFrom(formatNumber(prediction.km, 1), formatDate(prediction.date))} accent />
          ) : null}
          {race.goal_time_s ? <Stat label={R.goalVs} value={formatDuration(race.goal_time_s)} /> : null}
        </div>
      )}
    </>
  );
  const cls = cn("band group/rc @container relative isolate block overflow-hidden rounded-[22px] p-5 sm:p-6", href && "lift", className);
  return href ? <Link href={href} className={cls}>{body}</Link> : <section className={cls}>{body}</section>;
}

function Stat({ label, value, hint, accent }: { label: string; value: string; hint?: string; accent?: boolean }) {
  return (
    <div className="min-w-0 rounded-[16px] border border-band-line p-3">
      <div className="eyebrow truncate text-3xs text-band-muted">{label}</div>
      <div className={cn("mt-1 font-display text-2xl leading-none tabular", accent && "text-copper")}>{value}</div>
      {hint && <div className="mt-1 truncate text-[11px] text-band-muted">{hint}</div>}
    </div>
  );
}
