import Link from "next/link";
import { ChevronLeft, ChevronRight, TrendingUp } from "lucide-react";
import { g } from "@/lib/i18n/goals";
import type { QuarterView } from "@/lib/data/goals";
import { formatDateRange, formatNumber } from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { ProgressRing } from "@/components/ui/progress";
import { PrintButton } from "./print-button";

const Q = g.quarter;

export function verdictKey(r: QuarterView["report"]): keyof typeof Q.verdict {
  if (!r.closed && r.weeks < 3) return "early";
  if (r.consistency >= 0.85) return "top";
  if (r.consistency >= 0.65) return "good";
  if (r.consistency >= 0.4) return "mid";
  return "low";
}

/** The quarter as a board report. `reviewSlot` replaces the read-only coach comment (coach editing form). */
export function QuarterReport({ view, hrefFor, reviewSlot }: { view: QuarterView; hrefFor: (index: number) => string; reviewSlot?: React.ReactNode }) {
  const { bounds, report: r, exerciseNames, review } = view;
  const pct = Math.round(r.consistency * 100);
  const missedCheckins = Math.max(0, r.checkinsExpected - r.checkinsSent);
  const kpis = [
    { label: Q.strength, value: String(r.strengthSessions) },
    { label: Q.runs, value: String(r.runs), hint: r.runs ? `${formatNumber(r.km, 1)} km · ${Q.runHours(formatNumber(r.runHours, 1))}` : undefined },
    { label: Q.streak, value: String(r.bestStreak), hint: Q.streakHint },
    { label: Q.checkins, value: `${r.checkinsSent}/${r.checkinsExpected}`, hint: Q.checkinsHint(r.checkinsSent, r.checkinsExpected) },
    { label: Q.food, value: String(r.foodDays) },
    ...(r.waist ? [{ label: Q.waist, value: `${r.waist.to - r.waist.from > 0 ? "+" : ""}${formatNumber(r.waist.to - r.waist.from, 1)} cm`, hint: `${formatNumber(r.waist.from, 1)} → ${formatNumber(r.waist.to, 1)} cm` }] : []),
  ];

  return (
    <div className="stagger grid gap-4 print:gap-3">
      <section className="band relative isolate overflow-hidden rounded-[28px] px-5 py-6 sm:px-8 sm:py-8">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="eyebrow eyebrow-line text-3xs text-band-muted">{Q.eyebrow(bounds.index + 1)}</div>
            <h1 className="mt-3 font-display text-4xl leading-[1.05] sm:text-5xl">{Q.title}</h1>
            <p className="mt-2 text-sm text-band-muted">{formatDateRange(bounds.start, bounds.end)} · {r.closed ? Q.closed : `${Q.inProgress}, ${Q.weekOf(r.weeks)}`}</p>
          </div>
          <nav className="flex items-center gap-1.5 print:hidden" aria-label={Q.title}>
            {bounds.index > 0 && <Link href={hrefFor(bounds.index - 1)} aria-label={Q.prev} className="grid size-10 place-items-center rounded-full border border-band-line transition-colors duration-200 hover:border-accent hover:text-accent"><ChevronLeft className="size-4" /></Link>}
            {bounds.index < bounds.current && <Link href={hrefFor(bounds.index + 1)} aria-label={Q.next} className="grid size-10 place-items-center rounded-full border border-band-line transition-colors duration-200 hover:border-accent hover:text-accent"><ChevronRight className="size-4" /></Link>}
            <PrintButton label={Q.print} />
          </nav>
        </div>

        <div className="mt-6 grid gap-5 sm:grid-cols-[auto_1fr] sm:items-center">
          <ProgressRing value={pct} size={132} stroke={10} tone="copper" track="var(--color-band-line)">
            <span className="grid place-items-center">
              <span className="font-display text-4xl leading-none tabular">{pct}%</span>
              <span className="mt-1 text-[10px] uppercase tracking-[0.1em] text-band-muted">{Q.consistency}</span>
            </span>
          </ProgressRing>
          <div className="min-w-0">
            <p className="font-display text-2xl leading-snug sm:text-[1.75rem]">„{Q.verdict[verdictKey(r)]}“</p>
            <p className="mt-2 text-sm text-band-muted">{Q.consistencyHint(r.activeWeeks, r.weeks)}</p>
          </div>
        </div>
      </section>

      <section aria-label={Q.kpi} className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3">
        {kpis.map((k) => (
          <div key={k.label} className="@container lift min-w-0 rounded-[22px] border border-line bg-surface p-4 hover:border-ink sm:p-5">
            <div className="eyebrow truncate text-3xs text-muted">{k.label}</div>
            <div className="mt-2 whitespace-nowrap font-display text-[clamp(1.75rem,22cqw,2.75rem)] leading-none tabular">{k.value}</div>
            {k.hint && <div className="mt-1.5 truncate text-xs text-muted">{k.hint}</div>}
          </div>
        ))}
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader title={Q.gainsTitle} description={Q.gainsHelp} />
          <CardBody>
            {r.gains.length === 0 ? <p className="text-sm text-muted">{Q.gainsNone}</p> : (
              <ul className="grid gap-1.5 [&>*]:min-w-0">
                {r.gains.slice(0, 5).map((x, i) => (
                  <li key={x.exercise_id} className="row-hover flex items-center gap-3 rounded-[14px] px-3 py-2.5">
                    <span className={cn("grid size-9 shrink-0 place-items-center rounded-full", i === 0 ? "bg-accent text-on-ink" : "bg-subtle text-muted")}><TrendingUp className="size-4" /></span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">{exerciseNames[x.exercise_id] ?? "–"}</span>
                      <span className="text-3xs font-medium uppercase tracking-[0.06em] text-muted">{formatNumber(x.from, 1)} → {formatNumber(x.to, 1)} kg</span>
                    </span>
                    <span className={cn("font-display text-xl leading-none tabular", x.pct > 0 ? "text-accent" : "text-muted")}>{x.pct > 0 ? "+" : ""}{x.pct}%</span>
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>
        <Card>
          <CardHeader title={Q.lossesTitle} />
          <CardBody className="grid gap-3 text-sm leading-relaxed">
            <p className="rounded-[16px] bg-subtle p-3.5">{Q.zeroWeeks(r.zeroWeeks)}</p>
            <p className="rounded-[16px] bg-subtle p-3.5">{Q.checkinMissed(missedCheckins)}</p>
          </CardBody>
        </Card>
      </div>

      {reviewSlot ?? (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader title={Q.coachNote} />
            <CardBody><p className="whitespace-pre-line text-sm leading-relaxed text-ink-2">{review?.coach_note || <span className="text-muted">{Q.coachNoteNone}</span>}</p></CardBody>
          </Card>
          <Card>
            <CardHeader title={Q.goals} />
            <CardBody>
              {review?.goals ? (
                <ol className="grid gap-2">
                  {review.goals.split("\n").map((l) => l.trim()).filter(Boolean).map((l, i) => (
                    <li key={i} className="flex gap-3 text-sm"><span className="grid size-6 shrink-0 place-items-center rounded-full bg-ink text-[11px] font-bold text-on-ink">{i + 1}</span><span className="min-w-0 pt-0.5">{l}</span></li>
                  ))}
                </ol>
              ) : <p className="text-sm text-muted">{Q.goalsNone}</p>}
            </CardBody>
          </Card>
        </div>
      )}
    </div>
  );
}
