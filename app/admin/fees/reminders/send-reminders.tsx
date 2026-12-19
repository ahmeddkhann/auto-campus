"use client";

import { useActionState } from "react";

import { sendFeeReminders } from "@/actions/fees";
import { buttonPrimaryClassName } from "@/components/ui/field";
import { FormAlert } from "@/components/ui/form-alert";
import type { ActionState } from "@/lib/utils/action-state";

export function SendReminders({
  feeIds,
  parents,
}: {
  feeIds: string[];
  parents: number;
}) {
  const [state, formAction, pending] = useActionState<ActionState, FormData>(
    sendFeeReminders,
    null
  );

  return (
    <form action={formAction} className="space-y-4">
      <FormAlert error={state?.error} success={state?.success} />
      {feeIds.map((id) => (
        <input key={id} type="hidden" name="student_fee_id" value={id} />
      ))}
      {parents > 0 ? (
        <button type="submit" disabled={pending} className={buttonPrimaryClassName}>
          {pending
            ? "Sending..."
            : `Email ${parents} ${parents === 1 ? "parent" : "parents"}`}
        </button>
      ) : null}
    </form>
  );
}
