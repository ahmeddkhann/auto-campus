"use client";

import { startAdmissionUpload, submitAdmission } from "@/actions/admissions";
import { FormAlert } from "@/components/ui/form-alert";
import { fieldClassName, labelClassName } from "@/components/ui/field";
import { SITE_TEXT, sayIn, type Language } from "@/lib/website/words";
import {
  ADMISSION_DOC_ACCEPT,
  ADMISSION_DOC_MAX_FILES,
  checkAdmissionDocuments,
} from "@/validations/admission";
import type { ActionState } from "@/lib/utils/action-state";
import { sendFile } from "@/lib/utils/send-file";
import { useSavingForm } from "@/lib/utils/use-saving-form";

/** The files go straight to the storage, and then the application is sent. */
async function sendApplication(_previous: ActionState, formData: FormData): Promise<ActionState> {
  // Browsers send an empty File when no document is chosen.
  const files = formData
    .getAll("documents")
    .filter((file): file is File => file instanceof File && file.size > 0);
  formData.delete("documents");
  try {
    if (files.length === 0) return await submitAdmission(formData, []);

    const { uploads, error } = await startAdmissionUpload(
      formData,
      files.map(({ name, type, size }) => ({ name, type, size }))
    );
    if (!uploads) return { error };
    for (const [index, upload] of uploads.entries()) {
      if (!(await sendFile(upload, files[index]))) {
        return { error: "Could not upload your documents. Please try again." };
      }
    }
    return await submitAdmission(
      formData,
      uploads.map(({ path }, index) => ({ path, name: files[index].name }))
    );
  } catch {
    return { error: "There is no connection. Please try again." };
  }
}

export function PublicAdmissionForm({
  classes,
  lang,
}: {
  classes: Array<{ id: string; label: string }>;
  lang: Language;
}) {
  const t = SITE_TEXT[lang].form;
  const [state, formProps, pending] = useSavingForm(sendApplication);

  /** What a visitor typed is sent as it is. Only the labels are translated. */
  function field(
    name: string,
    label: string,
    input: React.InputHTMLAttributes<HTMLInputElement> = {}
  ) {
    return (
      <div className={name === "student_name" ? "sm:col-span-2" : undefined}>
        <label htmlFor={name} className={labelClassName}>
          {label}
          {input.required ? " *" : ""}
        </label>
        <input id={name} name={name} className={fieldClassName} {...input} />
      </div>
    );
  }

  return (
    <form
      {...formProps}
      className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-950"
    >
      <p className="text-sm text-zinc-500">{t.required}</p>
      {classes.length === 0 ? <FormAlert error={t.closed} /> : null}
      <div className="grid gap-4 sm:grid-cols-2">
        {field("student_name", t.student, { required: true })}
        {field("email", t.email, {
          type: "email",
          required: true,
          dir: "ltr",
          autoComplete: "email",
          placeholder: "name@example.com",
        })}
        {field("phone", t.phone, {
          type: "tel",
          dir: "ltr",
          autoComplete: "tel",
          placeholder: "0300 1234567",
        })}
        {field("father_name", t.father)}
        {field("mother_name", t.mother)}
        {field("date_of_birth", t.birth, { type: "date" })}
        <div>
          <label htmlFor="gender" className={labelClassName}>
            {t.gender}
          </label>
          <select id="gender" name="gender" className={fieldClassName}>
            <option value="">{t.choose}</option>
            <option value="male">{t.male}</option>
            <option value="female">{t.female}</option>
            <option value="other">{t.other}</option>
          </select>
        </div>
        <div>
          <label htmlFor="class_id" className={labelClassName}>
            {t.class} *
          </label>
          <select id="class_id" name="class_id" required className={fieldClassName}>
            <option value="">{t.chooseClass}</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </div>
        {field("previous_school", t.previous)}
        <div className="sm:col-span-2">
          <label htmlFor="address" className={labelClassName}>
            {t.address}
          </label>
          <textarea id="address" name="address" rows={3} className={fieldClassName} />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="documents" className={labelClassName}>
            {t.documents}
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
              input.setCustomValidity(message ? sayIn(lang, message) : "");
              if (message) input.reportValidity();
            }}
            className={fieldClassName}
          />
          <p id="documents-hint" className="mt-1 text-xs text-zinc-500">
            {t.documentsHint(ADMISSION_DOC_MAX_FILES)}
          </p>
        </div>
      </div>
      {/* Next to the button, so it is seen without scrolling up. */}
      {pending ? null : (
        <FormAlert
          error={state?.error && sayIn(lang, state.error)}
          success={state?.success && sayIn(lang, state.success)}
        />
      )}
      <button
        type="submit"
        disabled={pending || classes.length === 0}
        className="w-full rounded-lg bg-linear-to-r/srgb from-brand-from to-brand-to px-5 py-3 text-sm font-semibold text-brand-on ring-1 ring-inset ring-black/10 transition hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-text disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto dark:ring-white/15"
      >
        {pending ? t.sending : t.send}
      </button>
    </form>
  );
}
