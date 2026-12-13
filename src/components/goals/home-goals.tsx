import Link from "next/link";
import { ArrowUpRight, BriefcaseBusiness, Flag, Plane } from "lucide-react";
import { g } from "@/lib/i18n/goals";
import type { Race } from "@/lib/goals/race";
import type { QuarterBounds } from "@/lib/goals/quarter";
import type { Trip } from "@/lib/data/goals";
import { daysBetween, formatDate, formatDateRange } from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";
import { RaceCountdown } from "./race-countdown";

/** Home row: goal race countdown, travel mode and the quarter in progress. */
export function HomeGoals({ race, prediction, trip, quarter, today }: {
  race: Race | null; prediction: { seconds: number; km: number; date: string } | null;
  trip: { trip: Trip; active: boolean } | null; quarter: QuarterBounds | null; today: string;
}) {
  const week = quarter ? Math.min(13, Math.floor(daysBetween(quarter.start, today) / 7) + 1) : 0;
  return (
    <section className="stagger grid gap-3 md:grid-cols-2 lg:grid-cols-3">
      {race ? (
        <RaceCountdown race={race} today={today} prediction={prediction} href="/klijent/trka" className="md:row-span-2" />
      ) : (
        <Tile href="/klijent/trka?nova=1" icon={<Flag className="size-5" />} eyebrow={g.race.title} title={g.race.emptyCta} text={g.race.empty} />
      )}
      {trip ? (
        <Tile href="/klijent/putovanja" icon={<Plane className="size-5" />} accent
          eyebrow={trip.active ? g.trip.activeNow : g.trip.homeCardSoon}
          title={trip.trip.place || (trip.active ? g.trip.homeCard : g.trip.homeCardSoon)}
          text={`${formatDateRange(trip.trip.starts_on, trip.trip.ends_on)} · ${g.trip.homeCta}`} />
      ) : (
        <Tile href="/klijent/putovanja?novo=1" icon={<Plane className="size-5" />} eyebrow={g.trip.title} title={g.trip.add} text={g.trip.subtitle} />
      )}
      {quarter && (
        <Tile href="/klijent/kvartal" icon={<BriefcaseBusiness className="size-5" />} eyebrow={g.quarter.eyebrow(quarter.index + 1)} title={g.quarter.title}
          text={`${g.quarter.weekOf(week)} · ${g.quarter.subtitle}`} footer={`${formatDate(quarter.start)} – ${formatDate(quarter.end)}`} />
      )}
    </section>
  );
}

function Tile({ href, icon, eyebrow, title, text, footer, accent }: { href: string; icon: React.ReactNode; eyebrow: string; title: string; text: string; footer?: string; accent?: boolean }) {
  return (
    <Link href={href} className={cn("group lift flex min-w-0 gap-4 rounded-[22px] border-[1.5px] p-5 hover:border-ink", accent ? "border-accent bg-accent-soft/60" : "border-line bg-surface")}>
      <span className={cn("grid size-11 shrink-0 place-items-center rounded-full transition-colors duration-200", accent ? "bg-accent text-on-ink" : "bg-subtle text-ink group-hover:bg-ink group-hover:text-on-ink")}>{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="eyebrow block truncate text-3xs text-accent">{eyebrow}</span>
        <span className="mt-1 block font-display text-2xl leading-tight">{title}</span>
        <span className="mt-1 line-clamp-2 block text-sm text-muted">{text}</span>
        {footer && <span className="mt-1.5 block text-xs text-faint">{footer}</span>}
      </span>
      <ArrowUpRight className="size-4 shrink-0 text-muted transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
    </Link>
  );
}
