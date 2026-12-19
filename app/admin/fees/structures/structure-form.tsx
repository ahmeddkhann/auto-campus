"use client";

import { createFeeStructure } from "@/actions/fees";
import { FormAlert } from "@/components/ui/form-alert";
import {
  buttonPrimaryClassName,
  cardClassName,
  fieldClassName,
  labelClassName,
} from "@/components/ui/field";
import { useSavingForm } from "@/lib/utils/use-saving-form";

export function FeeStructureForm({
  classes,
}: {
  classes: Array<{ id: string; name: string }>;
}) {
  const [state, formProps, pending] = useSavingForm(createFeeStructure);

  return (
    <form {...formProps} className={`${cardClassName} space-y-4`}>
      <h3 className="text-base font-semibold">Add a tuition fee</h3>
      <FormAlert error={state?.error} success={state?.success} />
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="class_id" className={labelClassName}>
            Class
          </label>
          <select
            id="class_id"
            name="class_id"
            required
            defaultValue=""
            className={fieldClassName}
          >
            <option value="" disabled>
              Select class
            </option>
            {classes.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </div>
        <input type="hidden" name="fee_type" value="tuition" />
        <div>
          <label htmlFor="amount" className={labelClassName}>
            Tuition amount
          </label>
          <input
            id="amount"
            name="amount"
            type="number"
            min={0}
            step="0.01"
            required
            className={fieldClassName}
          />
        </div>
        <div>
          <label htmlFor="academic_year" className={labelClassName}>
            School year
          </label>
          <input
            id="academic_year"
            name="academic_year"
            required
            placeholder="2026-27"
            className={fieldClassName}
          />
        </div>
      </div>
      <button type="submit" disabled={pending} className={buttonPrimaryClassName}>
        {pending ? "Saving..." : "Add structure"}
      </button>
    </form>
  );
}
