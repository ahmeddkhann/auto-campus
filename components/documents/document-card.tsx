"use client";

import { useRef, useState, useTransition } from "react";

import {
  changeDocument,
  removeDocument,
  retryDocument,
  startNewVersion,
} from "@/actions/documents";
import { ConfirmButton } from "@/components/ui/confirm-button";
import {
  buttonPrimaryClassName,
  buttonSecondaryClassName,
  fieldClassName,
  labelClassName,
} from "@/components/ui/field";
import { FormAlert } from "@/components/ui/form-alert";
import type { DocumentRow } from "@/lib/dal/documents";
import { AUDIENCE_LABELS, megabytes } from "@/lib/documents/limits";
import type { ActionState } from "@/lib/utils/action-state";
import { useSavingForm } from "@/lib/utils/use-saving-form";

import { AudienceFields } from "./audience-fields";
import { useUpload } from "./use-upload";

type Version = Omit<DocumentRow, "next">;

const STATUS: Record<string, { label: string; className: string }> = {
  waiting: { label: "Waiting", className: "bg-zinc-100 text-zinc-700 dark:bg-zinc-900 dark:text-zinc-300" },
  reading: { label: "Reading", className: "bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300" },
  ready: { label: "Ready", className: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300" },
  failed: { label: "Failed", className: "bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300" },
};

const day = (value: string) =>
  new Date(value).toLocaleDateString("en-GB", { dateStyle: "medium", timeZone: "Asia/Karachi" });

function Badge({ label, className }: { label: string; className: string }) {
  return (
    <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${className}`}>{label}</span>
  );
}

/** How far a version is, and what to do when it failed. */
function Progress({ version }: { version: Version }) {
  const [state, setState] = useState<ActionState>(null);
  const [busy, startTransition] = useTransition();
  const { pieces_done: ready, pieces_total: total } = version;

  return (
    <>
      {version.pending && total > 0 ? (
        <div className="mt-2 text-sm text-zinc-500">
          {ready} of {total} pieces ready
          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800" aria-hidden>
            <div className="h-full rounded-full bg-blue-600" style={{ width: `${(ready / total) * 100}%` }} />
          </div>
        </div>
      ) : null}
      {version.status === "failed" ? (
        <div className="mt-2 space-y-2">
          <FormAlert error={state?.error ?? version.error ?? "Something went wrong."} />
          <button
            type="button"
            disabled={busy}
            className={buttonSecondaryClassName}
            onClick={() =>
              startTransition(async () =>
                setState(
                  await retryDocument(version.id).catch(() => ({
                    error: "There is no connection. Please try again.",
                  }))
                )
              )
            }
          >
            {busy ? "Please wait…" : "Try again"}
          </button>
        </div>
      ) : null}
      {version.note ? (
        <p className="mt-2 text-sm text-amber-700 dark:text-amber-300">{version.note}</p>
      ) : null}
    </>
  );
}

/** With `own`, for a teacher: the same card without the choices of an admin. */
export function DocumentCard({
  document,
  own = false,
}: {
  document: DocumentRow;
  own?: boolean;
}) {
  const { next } = document;
  const status = STATUS[document.status];
  const isPublic = document.audience === "public";

  return (
    <li className="py-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-medium break-words">{document.title}</p>
          <p className="text-sm break-words text-zinc-500">
            {document.file_name} · {megabytes(document.size_bytes)} ·{" "}
            {day(document.ready_at ?? document.created_at)}
          </p>
        </div>
        <div className="flex gap-2">
          {own ? null : (
            <Badge
              label={AUDIENCE_LABELS[document.audience]}
              className={
                isPublic
                  ? "bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-200"
                  : "bg-zinc-100 text-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
              }
            />
          )}
          <Badge {...status} />
        </div>
      </div>
      <Progress version={document} />

      {next ? (
        <div className="mt-3 rounded-lg border border-zinc-200 p-3 text-sm dark:border-zinc-800">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p>
              <span className="font-medium">New version:</span> {next.file_name}
            </p>
            <Badge {...STATUS[next.status]} />
          </div>
          <p className="mt-1 text-zinc-500">
            {document.status === "ready"
              ? "The old version answers until this one is ready."
              : "It takes the place of the old version when it is ready."}
          </p>
          <Progress version={next} />
          <div className="mt-2">
            <ConfirmButton
              action={removeDocument}
              fields={{ id: next.id }}
              label="Remove new version"
              question="Remove the new version?"
              detail="The old version stays as it is."
            />
          </div>
        </div>
      ) : null}

      <div className="mt-3 flex flex-wrap gap-3">
        {own ? null : <EditButton document={document} />}
        {own || next ? null : <ReplaceButton id={document.id} />}
        <ConfirmButton
          action={removeDocument}
          fields={{ id: document.id }}
          label="Remove"
          question={`Remove “${document.title}”?`}
          detail="The AI stops using it at once and the file is deleted. This cannot be undone."
        />
      </div>
    </li>
  );
}

function EditButton({ document }: { document: DocumentRow }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [state, formProps, pending] = useSavingForm(async (previous, formData) => {
    const result = await changeDocument(previous, formData);
    if (!result?.error) dialog.current?.close();
    return result;
  });

  return (
    <>
      <button
        type="button"
        className={buttonSecondaryClassName}
        onClick={() => dialog.current?.showModal()}
      >
        Change
      </button>
      <dialog
        ref={dialog}
        aria-label={`Change ${document.title}`}
        className="m-auto w-[min(32rem,calc(100vw-2rem))] rounded-2xl border border-zinc-200 bg-white p-6 text-left text-zinc-900 shadow-2xl backdrop:bg-black/50 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
      >
        {/* Starts again from what is saved now. */}
        <form key={document.title + document.audience} {...formProps} className="space-y-4">
          <input type="hidden" name="id" value={document.id} />
          <div>
            <label htmlFor={`title-${document.id}`} className={labelClassName}>
              Title
            </label>
            <input
              id={`title-${document.id}`}
              name="title"
              required
              minLength={2}
              maxLength={120}
              defaultValue={document.title}
              className={fieldClassName}
            />
          </div>
          <AudienceFields start={document.audience} />
          <FormAlert error={state?.error} />
          <div className="flex justify-end gap-3">
            <button
              type="button"
              className={buttonSecondaryClassName}
              onClick={() => dialog.current?.close()}
            >
              Cancel
            </button>
            <button type="submit" disabled={pending} className={buttonPrimaryClassName}>
              {pending ? "Saving…" : "Save"}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}

function ReplaceButton({ id }: { id: string }) {
  const input = useRef<HTMLInputElement>(null);
  const { state, step, upload } = useUpload();

  return (
    <>
      <button
        type="button"
        disabled={step !== null}
        className={buttonSecondaryClassName}
        onClick={() => input.current?.click()}
      >
        {step ?? "Replace file"}
      </button>
      <input
        ref={input}
        type="file"
        accept="application/pdf"
        hidden
        aria-label="New version"
        onChange={async (event) => {
          const file = event.target.files?.[0];
          event.target.value = ""; // The same file can be chosen again.
          if (!file) return;
          await upload(file, () =>
            startNewVersion({ id, fileName: file.name, size: file.size })
          );
        }}
      />
      {state?.error ? (
        <div className="order-last w-full">
          <FormAlert error={state.error} />
        </div>
      ) : null}
    </>
  );
}
