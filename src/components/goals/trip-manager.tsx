"use client";
import { useActionState, useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Dumbbell, Plane, Plus, Trash2 } from "lucide-react";
import type { ActionResult } from "@/lib/actions";
import { g } from "@/lib/i18n/goals";
import { t } from "@/lib/i18n/sr";
import { daysBetween, formatDateRange, todayISO } from "@/lib/utils/format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { CheckboxField } from "@/components/ui/choice";
import { Field } from "@/components/ui/field";
import { Input, Textarea } from "@/components/ui/input";
import { ConfirmDialog, Modal } from "@/components/ui/modal";
import { EmptyState } from "@/components/ui/empty-state";
import { useToast } from "@/components/ui/toast";
import { deleteTripAction, saveTripAction } from "@/app/actions/goals";

const T = g.trip;
export interface TripRow { id: string; starts_on: string; ends_on: string; place: string | null; has_gym: boolean; notes: string | null }

export function TripManager({ clientId, trips, autoOpen = false }: { clientId: string; trips: TripRow[]; autoOpen?: boolean }) {
  const router = useRouter();
  const { toast } = useToast();
  const [adding, setAdding] = useState(autoOpen);
  const [deleting, setDeleting] = useState<TripRow | null>(null);
  const [pending, start] = useTransition();
  const today = todayISO();
  const upcoming = trips.filter((x) => x.ends_on >= today);
  const past = trips.filter((x) => x.ends_on < today).reverse().slice(0, 5);

  const row = (x: TripRow, old = false) => {
    const active = x.starts_on <= today && x.ends_on >= today;
    return (
      <li key={x.id} className="row-hover flex items-center gap-3 rounded-[14px] px-3 py-2.5">
        <span className={active ? "grid size-9 shrink-0 place-items-center rounded-full bg-accent text-on-ink" : "grid size-9 shrink-0 place-items-center rounded-full bg-subtle text-muted"}><Plane className="size-4" /></span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold">{x.place || T.title}</span>
          <span className="block truncate text-xs text-muted">{formatDateRange(x.starts_on, x.ends_on)}{x.notes ? ` · ${x.notes}` : ""}</span>
        </span>
        {active ? <Badge tone="accent" dot>{T.activeBadge}</Badge> : !old && <Badge tone="outline">{T.startsIn(daysBetween(today, x.starts_on))}</Badge>}
        {x.has_gym && <Dumbbell className="size-4 shrink-0 text-muted" aria-label={T.hasGym} />}
        <Button size="icon-sm" variant="danger-ghost" aria-label={t.common.delete} onClick={() => setDeleting(x)}><Trash2 /></Button>
      </li>
    );
  };

  return (
    <Card>
      <CardHeader title={T.upcoming} action={<Button size="sm" onClick={() => setAdding(true)}><Plus className="size-4" />{T.add}</Button>} />
      <CardBody className="grid gap-4">
        {upcoming.length === 0 ? <EmptyState icon={<Plane />} title={T.none} className="border-0 py-6" /> : <ul className="grid gap-1.5 [&>*]:min-w-0">{upcoming.map((x) => row(x))}</ul>}
        {past.length > 0 && (
          <div>
            <div className="eyebrow mb-1.5 px-3 text-3xs text-muted">{T.past}</div>
            <ul className="grid gap-1.5 opacity-70 [&>*]:min-w-0">{past.map((x) => row(x, true))}</ul>
          </div>
        )}
      </CardBody>
      <Modal open={adding} onOpenChange={setAdding} title={T.add} description={T.subtitle}>
        {adding && <TripForm clientId={clientId} onDone={() => setAdding(false)} />}
      </Modal>
      <ConfirmDialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)} title={T.deleteConfirm} description={deleting ? `${deleting.place ?? ""} ${formatDateRange(deleting.starts_on, deleting.ends_on)}` : undefined} confirmLabel={t.common.delete} loading={pending}
        onConfirm={() => deleting && start(async () => {
          const res = await deleteTripAction(deleting.id);
          if (res.ok) { toast(T.deleted); setDeleting(null); router.refresh(); } else toast(res.error, "error");
        })} />
    </Card>
  );
}

function TripForm({ clientId, onDone }: { clientId: string; onDone: () => void }) {
  const router = useRouter();
  const { toast } = useToast();
  const [state, action, pending] = useActionState<ActionResult | null, FormData>(saveTripAction, null);
  const [gym, setGym] = useState(false);
  const [from, setFrom] = useState(todayISO());
  const errors = state && !state.ok ? state.fieldErrors ?? {} : {};
  useEffect(() => {
    if (state?.ok) { toast(T.saved); onDone(); router.refresh(); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  return (
    <form action={action} className="grid gap-4" noValidate>
      <input type="hidden" name="client_id" value={clientId} />
      <div className="grid grid-cols-2 gap-3">
        <Field label={T.from} htmlFor="trip-from" error={errors.starts_on}>
          <Input id="trip-from" name="starts_on" type="date" value={from} onChange={(e) => setFrom(e.target.value)} required aria-invalid={!!errors.starts_on} />
        </Field>
        <Field label={T.to} htmlFor="trip-to" error={errors.ends_on}>
          <Input id="trip-to" name="ends_on" type="date" min={from} defaultValue="" required aria-invalid={!!errors.ends_on} />
        </Field>
      </div>
      <Field label={T.place} htmlFor="trip-place" optional>
        <Input id="trip-place" name="place" placeholder={T.placePlaceholder} maxLength={120} />
      </Field>
      <CheckboxField id="trip-gym" name="has_gym" checked={gym} onCheckedChange={setGym} label={T.hasGym} />
      <Field label={T.notes} htmlFor="trip-notes" optional>
        <Textarea id="trip-notes" name="notes" rows={2} maxLength={1000} placeholder={T.notesPlaceholder} />
      </Field>
      {state && !state.ok && !Object.keys(errors).length && <p role="alert" className="text-sm font-medium text-danger">{state.error}</p>}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onDone}>{t.common.cancel}</Button>
        <Button type="submit" loading={pending}>{T.save}</Button>
      </div>
    </form>
  );
}
