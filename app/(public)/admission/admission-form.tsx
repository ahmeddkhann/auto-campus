"use client";

import { useActionState } from "react";

import { submitAdmission } from "@/actions/admissions";
import { FormAlert } from "@/components/ui/form-alert";
import {
  fieldClassName,
  labelClassName,
} from "@/components/ui/field";
import type { ActionState } from "@/lib/utils/action-state";
import {
  ADMISSION_DOC_ACCEPT,
  ADMISSION_DOC_MAX_FILES,
  checkAdmissionDocuments,
} from "@/validations/admission";

export function PublicAdmissionForm({
  classes,
}: {
  classes: Array<{ id: string; label: string }>;
}) {
  const [state, formAction, pending] = useActionState<ActionState, FormData>(
    submitAdmission,
    null
  );

  return (
    <form
      action={formAction}
      className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-950"
    >
      <FormAlert error={state?.error} success={state?.success} />
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label htmlFor="student_name" className={labelClassName}>
            Student name
          </label>
          <input
            id="student_name"
            name="student_name"
            required
            className={fieldClassName}
          />
        </div>
        <div>
          <label htmlFor="email" className={labelClassName}>
            Email
          </label>
          <input
            id="email"
            name="email"
            type="email"
            required
            className={fieldClassName}
          />
        </div>
        <div>
          <label htmlFor="phone" className={labelClassName}>
            Phone
          </label>
          <input id="phone" name="phone" className={fieldClassName} />
        </div>
        <div>
          <label htmlFor="father_name" className={labelClassName}>
            Father name
          </label>
          <input id="father_name" name="father_name" className={fieldClassName} />
        </div>
        <div>
          <label htmlFor="mother_name" className={labelClassName}>
            Mother name
          </label>
          <input id="mother_name" name="mother_name" className={fieldClassName} />
        </div>
        <div>
          <label htmlFor="date_of_birth" className={labelClassName}>
            Date of birth
          </label>
          <input
            id="date_of_birth"
            name="date_of_birth"
            type="date"
            className={fieldClassName}
          />
        </div>
        <div>
          <label htmlFor="gender" className={labelClassName}>
            Gender
          </label>
          <select id="gender" name="gender" className={fieldClassName}>
            <option value="">Select</option>
            <option value="male">Male</option>
            <option value="female">Female</option>
            <option value="other">Other</option>
          </select>
        </div>
        <div>
          <label htmlFor="class_id" className={labelClassName}>
            Applying for class
          </label>
          <select
            id="class_id"
            name="class_id"
            required
            className={fieldClassName}
          >
            <option value="">Select class</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="previous_school" className={labelClassName}>
            Previous school
          </label>
          <input
            id="previous_school"
            name="previous_school"
            className={fieldClassName}
          />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="address" className={labelClassName}>
            Address
          </label>
          <textarea
            id="address"
            name="address"
            rows={3}
            className={fieldClassName}
          />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="documents" className={labelClassName}>
            Documents (optional)
          </label>
          <input
            id="documents"
            name="documents"
            type="file"
            multiple
            accept={ADMISSION_DOC_ACCEPT}
            aria-describedby="documents-hint"
            onChange={(e) => {
              const input = e.currentTarget;
              const message = checkAdmissionDocuments(
                Array.from(input.files ?? [])
              );
              input.setCustomValidity(message ?? "");
              if (message) input.reportValidity();
            }}
            className={fieldClassName}
          />
          <p id="documents-hint" className="mt-1 text-xs text-zinc-500">
            Birth certificate, previous report card, etc. Up to{" "}
            {ADMISSION_DOC_MAX_FILES} files, JPG, PNG, WebP or PDF, 5 MB each.
          </p>
        </div>
      </div>
      <button
        type="submit"
        disabled={pending || classes.length === 0}
        className="rounded-lg bg-linear-to-r/srgb from-brand-from to-brand-to px-4 py-2 text-sm font-semibold text-brand-on ring-1 ring-inset ring-black/10 dark:ring-white/15 transition hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-text disabled:cursor-not-allowed disabled:opacity-60"
      >
        {pending ? "Submitting..." : "Submit application"}
      </button>
    </form>
  );
}
