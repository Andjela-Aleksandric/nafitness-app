"use client";
import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import type { ActionResult } from "@/lib/actions";
import { g } from "@/lib/i18n/goals";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Textarea } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { saveQuarterReviewAction } from "@/app/actions/goals";

const Q = g.quarter;

/** Coaches write the "board comment" and next-quarter goals; the client sees them in her report. */
export function QuarterReviewForm({ clientId, quarterStart, review }: { clientId: string; quarterStart: string; review: { coach_note: string | null; goals: string | null } | null }) {
  const router = useRouter();
  const { toast } = useToast();
  const [state, action, pending] = useActionState<ActionResult | null, FormData>(saveQuarterReviewAction, null);
  useEffect(() => {
    if (state?.ok) { toast(Q.saved); router.refresh(); }
    else if (state && !state.ok) toast(state.error, "error");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);
  return (
    <Card>
      <CardHeader title={Q.edit} />
      <CardBody>
        <form action={action} className="grid gap-4 lg:grid-cols-2">
          <input type="hidden" name="client_id" value={clientId} />
          <input type="hidden" name="quarter_start" value={quarterStart} />
          <Field label={Q.coachNote} htmlFor="q-note">
            <Textarea id="q-note" name="coach_note" rows={6} maxLength={3000} defaultValue={review?.coach_note ?? ""} placeholder={Q.notePlaceholder} />
          </Field>
          <Field label={Q.goals} htmlFor="q-goals">
            <Textarea id="q-goals" name="goals" rows={6} maxLength={3000} defaultValue={review?.goals ?? ""} placeholder={Q.goalsPlaceholder} />
          </Field>
          <div className="flex justify-end lg:col-span-2">
            <Button type="submit" loading={pending}>{Q.save}</Button>
          </div>
        </form>
      </CardBody>
    </Card>
  );
}
