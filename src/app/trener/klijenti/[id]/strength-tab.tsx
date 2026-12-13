import Link from "next/link";
import { ChevronRight, Plus } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getStrengthAnalytics, listExercises } from "@/lib/data/strength";
import { t } from "@/lib/i18n/sr";
import { formatDate, todayISO } from "@/lib/utils/format";
import { planPhase, type PlanRow } from "@/lib/plans/current";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { StrengthAnalyticsView } from "@/components/strength/strength-analytics";
import { WorkoutComparison } from "@/components/strength/workout-comparison";
import { WorkoutProgress } from "@/components/strength/workout-progress";
import { WorkoutHistory } from "@/components/strength/workout-history";

const tone = { draft: "neutral", scheduled: "info", active: "success", completed: "outline", archived: "outline" } as const;

export async function ProgramsCard({ clientId, table, basePath, title }: { clientId: string; table: "training_programs" | "running_programs" | "nutrition_plans"; basePath: string; title: string }) {
  const supabase = await createClient();
  const { data } = await supabase.from(table).select("id, client_id, name, status, start_date, updated_at").eq("client_id", clientId).order("updated_at", { ascending: false });
  const rows = (data ?? []) as (PlanRow & { name: string })[];
  const today = todayISO();
  return (
    <Card>
      <CardHeader title={title} action={<Link href={`${basePath}/novi?klijent=${clientId}`} className={buttonVariants({ size: "sm" })}><Plus className="size-4" />{t.common.add}</Link>} />
      <CardBody>
        {!data?.length ? <p className="text-sm text-muted">{t.profile.overview.noPrograms}</p> : (
          <ul className="-mx-2 grid [&>*]:min-w-0">
            {data.map((p) => (
              <li key={p.id as string}>
                <Link href={`${basePath}/${p.id}`} className="flex items-center gap-2 rounded-[12px] px-2 py-2.5 hover:bg-hover">
                  <div className="min-w-0 flex-1"><div className="truncate font-semibold">{p.name as string}</div>{p.start_date && <div className="text-xs text-muted">{t.strength.startDate} {formatDate(p.start_date as string)}</div>}</div>
                  <PhaseBadge row={p as PlanRow} rows={rows} today={today} /><ChevronRight className="size-4 text-faint" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </CardBody>
    </Card>
  );
}

function PhaseBadge({ row, rows, today }: { row: PlanRow; rows: PlanRow[]; today: string }) {
  const phase = planPhase(row, rows, today);
  return <Badge tone={tone[phase]}>{phase === "scheduled" && row.start_date ? t.strength.startsOn(formatDate(row.start_date)) : t.strength.status[phase]}</Badge>;
}

export async function StrengthTab({ clientId }: { clientId: string }) {
  const [{ analytics, sessions, sets }, exercises] = await Promise.all([getStrengthAnalytics(clientId), listExercises(true)]);
  const names = Object.fromEntries(exercises.map((e) => [e.id, e.name]));
  const recent = sessions.slice(0, 10);
  return (
    <div className="grid gap-4 xl:grid-cols-[380px_1fr]">
      <div className="grid content-start gap-4">
        <ProgramsCard clientId={clientId} table="training_programs" basePath="/trener/trening" title={t.strength.programsTitle} />
        <Card>
          <CardHeader title={t.workout.history} />
          <CardBody>
            <WorkoutHistory sessions={recent} sets={sets} names={names} />
          </CardBody>
        </Card>
      </div>
      <div className="grid min-w-0 content-start gap-4"><WorkoutProgress sessions={sessions} sets={sets} names={names} /><WorkoutComparison sessions={sessions} sets={sets} names={names} /><StrengthAnalyticsView data={analytics} names={names} /></div>
    </div>
  );
}
