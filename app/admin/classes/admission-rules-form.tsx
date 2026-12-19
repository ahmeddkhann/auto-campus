"use client";

import { useActionState, useId } from "react";

import { saveAdmissionRules } from "@/actions/classes";
import {
  buttonSecondaryClassName,
  fieldClassName,
  labelClassName,
} from "@/components/ui/field";
import { FormAlert } from "@/components/ui/form-alert";

/** Ages and places. The AI admission review uses them. */
export function AdmissionRulesForm({
  classId,
  minAge,
  maxAge,
  sections,
}: {
  classId: string;
  minAge: number | null;
  maxAge: number | null;
  sections: { id: string; name: string; capacity: number | null }[];
}) {
  const [state, action, pending] = useActionState(saveAdmissionRules, null);
  const id = useId();
  const fields = [
    { name: "min_age", label: "Youngest age", value: minAge, max: 30 },
    { name: "max_age", label: "Oldest age", value: maxAge, max: 30 },
    ...sections.map((section) => ({
      name: `capacity_${section.id}`,
      label: `Places in ${section.name}`,
      value: section.capacity,
      max: 1000,
    })),
  ];

  return (
    <details className="mt-4 text-sm" open={state?.error ? true : undefined}>
      <summary className="cursor-pointer font-medium text-blue-600 dark:text-blue-400">
        Ages and places for admissions
      </summary>
      <form action={action} className="mt-3 space-y-3">
        <FormAlert error={state?.error} success={state?.success} />
        <input type="hidden" name="class_id" value={classId} />
        {sections.map((section) => (
          <input key={section.id} type="hidden" name="section_id" value={section.id} />
        ))}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {fields.map(({ name, label, value, max }) => (
            <div key={name}>
              <label htmlFor={`${id}${name}`} className={labelClassName}>
                {label}
              </label>
              <input
                id={`${id}${name}`}
                name={name}
                type="number"
                min={1}
                max={max}
                defaultValue={value ?? ""}
                placeholder="No limit"
                className={fieldClassName}
              />
            </div>
          ))}
        </div>
        <button type="submit" disabled={pending} className={buttonSecondaryClassName}>
          {pending ? "Saving…" : "Save"}
        </button>
      </form>
    </details>
  );
}
