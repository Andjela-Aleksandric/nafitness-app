import { getQuarterView } from "@/lib/data/goals";
import type { ClientRow } from "@/lib/data/types";
import { g } from "@/lib/i18n/goals";
import { todayISO } from "@/lib/utils/format";
import { EmptyState } from "@/components/ui/empty-state";
import { QuarterReport } from "@/components/goals/quarter-report";
import { QuarterReviewForm } from "@/components/goals/quarter-review-form";

export async function QuarterTab({ client, q }: { client: ClientRow; q?: string }) {
  if (client.start_date > todayISO()) return <EmptyState title={g.quarter.title} description={g.quarter.beforeStart} />;
  const view = await getQuarterView(client.id, client.start_date, q != null ? Number(q) - 1 : undefined);
  return (
    <QuarterReport view={view} hrefFor={(i) => `/trener/klijenti/${client.id}?tab=quarter&q=${i + 1}`}
      reviewSlot={view.available ? <QuarterReviewForm clientId={client.id} quarterStart={view.bounds.start} review={view.review} /> : undefined} />
  );
}
