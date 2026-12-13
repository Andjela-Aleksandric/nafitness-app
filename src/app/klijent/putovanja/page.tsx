import { Plane } from "lucide-react";
import { requireClient } from "@/lib/auth";
import { currentTrip, listTrips } from "@/lib/data/goals";
import { g } from "@/lib/i18n/goals";
import { formatDate } from "@/lib/utils/format";
import { PageHeader } from "@/components/ui/page-header";
import { TripManager } from "@/components/goals/trip-manager";
import { TravelKit } from "@/components/goals/travel-kit";

export const metadata = { title: g.trip.title };

export default async function TravelPage({ searchParams }: { searchParams: Promise<{ novo?: string }> }) {
  const viewer = await requireClient();
  const { novo } = await searchParams;
  const trips = await listTrips(viewer.client.id);
  const now = currentTrip(trips);
  return (
    <div className="grid gap-4">
      <PageHeader title={g.trip.title} description={g.trip.subtitle} />
      {now && (
        <section className="band flex items-center gap-4 rounded-[22px] p-5">
          <span className="grid size-12 shrink-0 place-items-center rounded-full bg-copper text-on-ink"><Plane className="size-5" /></span>
          <div className="min-w-0">
            <div className="eyebrow text-3xs text-band-muted">{now.active ? g.trip.activeNow : g.trip.homeCardSoon}</div>
            <div className="mt-1 truncate font-display text-2xl leading-tight">{now.trip.place || g.trip.title}</div>
            <div className="text-xs text-band-muted">{now.active ? g.trip.until(formatDate(now.trip.ends_on)) : formatDate(now.trip.starts_on)}</div>
          </div>
        </section>
      )}
      <TravelKit gymFirst={now?.trip.has_gym} />
      <TripManager clientId={viewer.client.id} trips={trips} autoOpen={novo === "1"} />
    </div>
  );
}
