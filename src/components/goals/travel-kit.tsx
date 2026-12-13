import { Clock, Utensils } from "lucide-react";
import { g } from "@/lib/i18n/goals";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { cn } from "@/lib/utils/cn";

const T = g.trip;

/** Hotel workouts and the business-lunch guide. `gymFirst` puts the hotel-gym session first. */
export function TravelKit({ gymFirst = false }: { gymFirst?: boolean }) {
  const workouts = [...T.workouts].sort((a, b) => (gymFirst ? Number(b.key === "gym") - Number(a.key === "gym") : Number(b.key === "room") - Number(a.key === "room")));
  return (
    <div className="grid gap-4 lg:grid-cols-5">
      <Card className="lg:col-span-3">
        <CardHeader title={T.workoutsTitle} description={T.workoutsHelp} />
        <CardBody className="grid gap-2.5 sm:grid-cols-2">
          {workouts.map((w, i) => (
            <details key={w.key} open={i === 0} className={cn("group/w rounded-[16px] border-[1.5px] p-4 transition-colors duration-200 open:border-ink hover:border-ink", i === 0 ? "border-accent" : "border-line")}>
              <summary className="flex cursor-pointer list-none items-start justify-between gap-3 [&::-webkit-details-marker]:hidden">
                <span className="min-w-0">
                  <span className="block font-display text-xl leading-tight">{w.name}</span>
                  <span className="mt-1 flex items-center gap-1.5 text-xs text-muted"><Clock className="size-3.5" />{w.time} · {w.gear}</span>
                </span>
                <span aria-hidden className="mt-1 grid size-6 shrink-0 place-items-center rounded-full bg-subtle text-sm transition-transform duration-200 group-open/w:rotate-45">+</span>
              </summary>
              <p className="mt-3 text-sm leading-relaxed text-muted">{w.intro}</p>
              <ol className="mt-3 grid gap-1.5 text-sm">
                {w.items.map((it, j) => (
                  <li key={j} className="flex gap-2.5"><span className="w-4 shrink-0 font-display text-accent tabular">{j + 1}</span><span className="min-w-0">{it}</span></li>
                ))}
              </ol>
            </details>
          ))}
        </CardBody>
      </Card>
      <Card className="lg:col-span-2">
        <CardHeader title={T.restaurantTitle} description={T.restaurantHelp} />
        <CardBody>
          <ul className="grid gap-3">
            {T.restaurant.map((r) => (
              <li key={r.title} className="flex gap-3">
                <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-full bg-copper-soft text-copper-ink"><Utensils className="size-3.5" /></span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold">{r.title}</span>
                  <span className="block text-sm leading-relaxed text-muted">{r.text}</span>
                </span>
              </li>
            ))}
          </ul>
        </CardBody>
      </Card>
    </div>
  );
}
