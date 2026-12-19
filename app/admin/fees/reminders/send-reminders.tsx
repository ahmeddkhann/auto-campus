"use client";

import { sendFeeReminders } from "@/actions/fees";
import { buttonPrimaryClassName } from "@/components/ui/field";
import { FormAlert } from "@/components/ui/form-alert";
import { useSavingForm } from "@/lib/utils/use-saving-form";

export function SendReminders({
  feeIds,
  parents,
}: {
  feeIds: string[];
  parents: number;
}) {
  const [state, formProps, pending] = useSavingForm(sendFeeReminders);

  return (
    <form {...formProps} className="space-y-4">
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
