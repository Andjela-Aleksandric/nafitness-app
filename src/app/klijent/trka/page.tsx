import { requireClient } from "@/lib/auth";
import { listRaces } from "@/lib/data/goals";
import { listActivities } from "@/lib/data/running";
import { currentRace, predictRaceTime } from "@/lib/goals/race";
import { g } from "@/lib/i18n/goals";
import { todayISO } from "@/lib/utils/format";
import { PageHeader } from "@/components/ui/page-header";
import { RaceCountdown } from "@/components/goals/race-countdown";
import { RaceManager } from "@/components/goals/race-manager";

export const metadata = { title: g.race.title };

export default async function RacePage({ searchParams }: { searchParams: Promise<{ nova?: string }> }) {
  const viewer = await requireClient();
  const { nova } = await searchParams;
  const today = todayISO();
  const [races, runs] = await Promise.all([listRaces(viewer.client.id), listActivities(viewer.client.id, 120)]);
  const race = currentRace(races, today);
  const p = race?.kind === "run" && race.distance_m ? predictRaceTime(runs, race.distance_m, today) : null;
  return (
    <div className="mx-auto grid max-w-3xl gap-4">
      <PageHeader title={g.race.title} description={g.race.subtitle} />
      {race && <RaceCountdown race={race} today={today} prediction={p && { seconds: p.seconds, km: p.from.distance_m / 1000, date: p.from.performed_on }} />}
      {race?.kind === "run" && race.distance_m && !p && race.race_on >= today && <p className="px-1 text-sm text-muted">{g.race.predictionNone}</p>}
      <RaceManager clientId={viewer.client.id} races={races} autoOpen={nova === "1"} />
    </div>
  );
}
