"use client";
import { useActionState, useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Flag, Pencil, Plus, Trash2 } from "lucide-react";
import type { ActionResult } from "@/lib/actions";
import type { Race } from "@/lib/goals/race";
import { g } from "@/lib/i18n/goals";
import { t } from "@/lib/i18n/sr";
import { formatDate, formatNumber, todayISO } from "@/lib/utils/format";
import { formatDuration } from "@/lib/utils/running";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input, InputWithUnit, NativeSelect, Textarea } from "@/components/ui/input";
import { ConfirmDialog, Modal } from "@/components/ui/modal";
import { EmptyState } from "@/components/ui/empty-state";
import { useToast } from "@/components/ui/toast";
import { deleteRaceAction, saveRaceAction } from "@/app/actions/goals";

const R = g.race;
const km = (m: number | null) => (m == null ? "" : String(Math.round(m / 100) / 10).replace(".", ","));
const dur = (s: number | null) => (s ? formatDuration(s) : "");

/** The client's races: add, edit, delete. Coaches can use it for a client too. */
export function RaceManager({ clientId, races, autoOpen = false }: { clientId: string; races: Race[]; autoOpen?: boolean }) {
  const router = useRouter();
  const { toast } = useToast();
  const [editing, setEditing] = useState<Race | "new" | null>(autoOpen && races.length === 0 ? "new" : null);
  const [deleting, setDeleting] = useState<Race | null>(null);
  const [pending, start] = useTransition();
  const today = todayISO();

  return (
    <Card>
      <CardHeader title={R.otherRaces} action={<Button size="sm" onClick={() => setEditing("new")}><Plus className="size-4" />{R.add}</Button>} />
      <CardBody>
        {races.length === 0 ? (
          <EmptyState icon={<Flag />} title={R.empty} className="border-0 py-8" action={<Button onClick={() => setEditing("new")}>{R.emptyCta}</Button>} />
        ) : (
          <ul className="grid gap-1.5 [&>*]:min-w-0">
            {races.map((r) => (
              <li key={r.id} className="row-hover group flex items-center gap-3 rounded-[14px] px-3 py-2.5">
                <span className={r.race_on >= today ? "grid size-9 shrink-0 place-items-center rounded-full bg-accent text-on-ink" : "grid size-9 shrink-0 place-items-center rounded-full bg-subtle text-muted"}><Flag className="size-4" /></span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{r.name}</span>
                  <span className="block truncate text-xs text-muted">
                    {formatDate(r.race_on)} · {R.kinds[r.kind]}{r.distance_m ? ` · ${formatNumber(r.distance_m / 1000, 1)} km` : ""}
                    {r.result_time_s ? ` · ${formatDuration(r.result_time_s)}` : r.goal_time_s ? ` · ${R.goalVs.toLowerCase()} ${formatDuration(r.goal_time_s)}` : ""}
                  </span>
                </span>
                <Button size="icon-sm" variant="ghost" aria-label={R.edit} onClick={() => setEditing(r)}><Pencil /></Button>
                <Button size="icon-sm" variant="danger-ghost" aria-label={R.delete} onClick={() => setDeleting(r)}><Trash2 /></Button>
              </li>
            ))}
          </ul>
        )}
      </CardBody>

      <Modal open={editing != null} onOpenChange={(o) => !o && setEditing(null)} title={editing === "new" ? R.add : R.edit}>
        {editing != null && <RaceForm clientId={clientId} race={editing === "new" ? undefined : editing} onDone={() => setEditing(null)} />}
      </Modal>
      <ConfirmDialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)} title={R.deleteConfirm} description={deleting?.name} confirmLabel={t.common.delete} loading={pending}
        onConfirm={() => deleting && start(async () => {
          const res = await deleteRaceAction(deleting.id);
          if (res.ok) { toast(R.deleted); setDeleting(null); router.refresh(); } else toast(res.error, "error");
        })} />
    </Card>
  );
}

function RaceForm({ clientId, race, onDone }: { clientId: string; race?: Race; onDone: () => void }) {
  const router = useRouter();
  const { toast } = useToast();
  const [state, action, pending] = useActionState<ActionResult | null, FormData>(saveRaceAction, null);
  const [kind, setKind] = useState<string>(race?.kind ?? "run");
  const errors = state && !state.ok ? state.fieldErrors ?? {} : {};
  const past = !!race && race.race_on <= todayISO();
  useEffect(() => {
    if (state?.ok) { toast(R.saved); onDone(); router.refresh(); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  return (
    <form action={action} className="grid gap-4" noValidate>
      <input type="hidden" name="client_id" value={clientId} />
      {race && <input type="hidden" name="id" value={race.id} />}
      <Field label={R.name} htmlFor="race-name" error={errors.name}>
        <Input id="race-name" name="name" defaultValue={race?.name ?? ""} placeholder={R.namePlaceholder} maxLength={120} required aria-invalid={!!errors.name} />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={R.date} htmlFor="race-date" error={errors.race_on}>
          <Input id="race-date" name="race_on" type="date" defaultValue={race?.race_on ?? ""} required aria-invalid={!!errors.race_on} />
        </Field>
        <Field label={R.kind} htmlFor="race-kind">
          <NativeSelect id="race-kind" name="kind" value={kind} onChange={(e) => setKind(e.target.value)}>
            {(Object.keys(R.kinds) as (keyof typeof R.kinds)[]).map((k) => <option key={k} value={k}>{R.kinds[k]}</option>)}
          </NativeSelect>
        </Field>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {kind === "run" && (
          <Field label={R.distance} htmlFor="race-km" help={R.distanceHelp} error={errors.distance_km} optional>
            <InputWithUnit unit="km" id="race-km" name="distance_km" inputMode="decimal" defaultValue={km(race?.distance_m ?? null)} aria-invalid={!!errors.distance_km} />
          </Field>
        )}
        <Field label={R.goalTime} htmlFor="race-goal" help={R.goalTimeHelp} error={errors.goal_time} optional>
          <Input id="race-goal" name="goal_time" inputMode="numeric" placeholder="1:59:00" defaultValue={dur(race?.goal_time_s ?? null)} aria-invalid={!!errors.goal_time} />
        </Field>
        {past && (
          <Field label={R.result} htmlFor="race-result" error={errors.result_time} optional>
            <Input id="race-result" name="result_time" inputMode="numeric" placeholder="1:57:42" defaultValue={dur(race?.result_time_s ?? null)} aria-invalid={!!errors.result_time} />
          </Field>
        )}
      </div>
      <Field label={R.notes} htmlFor="race-notes" optional>
        <Textarea id="race-notes" name="notes" rows={2} maxLength={1000} defaultValue={race?.notes ?? ""} />
      </Field>
      {state && !state.ok && !Object.keys(errors).length && <p role="alert" className="text-sm font-medium text-danger">{state.error}</p>}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onDone}>{t.common.cancel}</Button>
        <Button type="submit" loading={pending}>{R.save}</Button>
      </div>
    </form>
  );
}
