import { requireClient } from "@/lib/auth";
import { getQuarterView } from "@/lib/data/goals";
import { g } from "@/lib/i18n/goals";
import { todayISO } from "@/lib/utils/format";
import { EmptyState } from "@/components/ui/empty-state";
import { QuarterReport } from "@/components/goals/quarter-report";

export const metadata = { title: g.quarter.title };

export default async function QuarterPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const viewer = await requireClient();
  const { q } = await searchParams;
  if (viewer.client.start_date > todayISO()) return <EmptyState title={g.quarter.title} description={g.quarter.beforeStart} />;
  const view = await getQuarterView(viewer.client.id, viewer.client.start_date, q != null ? Number(q) - 1 : undefined);
  return (
    <div className="mx-auto max-w-5xl">
      <QuarterReport view={view} hrefFor={(i) => `/klijent/kvartal?q=${i + 1}`} />
    </div>
  );
}
