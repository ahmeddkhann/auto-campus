"use client";

import { useState } from "react";

import { startDocument } from "@/actions/documents";
import {
  buttonPrimaryClassName,
  cardClassName,
  fieldClassName,
  labelClassName,
} from "@/components/ui/field";
import { FormAlert } from "@/components/ui/form-alert";

import { AudienceFields } from "./audience-fields";
import { useUpload } from "./use-upload";

const OWN_ADVICE = [
  ["Good to upload", "Book chapters, your notes, the syllabus, worksheets, lesson plans"],
  ["Do not upload", "Passwords, medical details, or students' personal details"],
];
const ADVICE = [
  ["Good as Public", "Fee policy, transport routes and times, uniform, holidays, school rules"],
  ["Good as Admin only", "Staff rules, leave policy, how to handle late fees"],
  ["Do not upload", "Passwords, medical details, or one student's fees and marks"],
];

/** With `own`, for a teacher: the document is only for the person who adds it. */
export function AddDocument({ own = false }: { own?: boolean }) {
  const { state, step, upload } = useUpload();
  // A new number empties the form after a finished upload.
  const [round, setRound] = useState(0);

  return (
    <section className={cardClassName} aria-labelledby="documents-add">
      <h2 id="documents-add" className="text-base font-semibold">
        Add a document
      </h2>
      <dl className="mt-3 space-y-1 rounded-lg bg-zinc-50 p-3 text-sm dark:bg-zinc-900">
        {(own ? OWN_ADVICE : ADVICE).map(([label, text]) => (
          <div key={label} className="sm:flex sm:gap-3">
            <dt className="shrink-0 font-medium sm:w-40">{label}</dt>
            <dd className="text-zinc-600 dark:text-zinc-400">{text}</dd>
          </div>
        ))}
      </dl>
      <form
        key={round}
        className="mt-4 space-y-4"
        onSubmit={async (event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          const file = data.get("file") as File;
          const isSaved = await upload(file, () =>
            startDocument({
              title: String(data.get("title")),
              ...(!own && { audience: String(data.get("audience")) }),
              fileName: file.name,
              size: file.size,
            })
          );
          if (isSaved) setRound((number) => number + 1);
        }}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="document-title" className={labelClassName}>
              Title
            </label>
            <input
              id="document-title"
              name="title"
              required
              minLength={2}
              maxLength={120}
              placeholder={own ? "Maths book, chapter 3" : "Fee policy 2026-27"}
              className={fieldClassName}
            />
          </div>
          <div>
            <label htmlFor="document-file" className={labelClassName}>
              PDF file
            </label>
            <input
              id="document-file"
              name="file"
              type="file"
              required
              accept="application/pdf"
              aria-describedby="document-file-help"
              className={fieldClassName}
            />
            <p id="document-file-help" className="mt-1 text-xs text-zinc-500">
              Up to 20 MB, with real text. Photos and scans of pages cannot be
              read. For Urdu, use a font such as Arial, not Nastaliq.
            </p>
          </div>
        </div>
        {own ? null : <AudienceFields />}
        <FormAlert error={state?.error} success={state?.success} />
        <button type="submit" disabled={step !== null} className={buttonPrimaryClassName}>
          {step ?? "Upload"}
        </button>
      </form>
    </section>
  );
}
