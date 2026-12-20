"use client";

import { useActionState, useId, useRef } from "react";

import {
  buttonPrimaryClassName,
  buttonSecondaryClassName,
} from "@/components/ui/field";
import { FormAlert } from "@/components/ui/form-alert";
import { toast } from "@/components/ui/toaster";
import type { ActionState } from "@/lib/utils/action-state";

/**
 * A button for work that is hard to undo. It asks first, and when the work is
 * refused it stays open and says why.
 */
export function ConfirmButton({
  action,
  fields,
  label = "Delete",
  question,
  detail = "This cannot be undone.",
  danger = true,
}: {
  action: (state: ActionState, formData: FormData) => Promise<ActionState>;
  /** Sent to the action, such as the id of the row. */
  fields: Record<string, string>;
  label?: string;
  question: string;
  detail?: string;
  danger?: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [state, formAction, pending] = useActionState(
    async (previous: ActionState, formData: FormData) => {
      const result = await action(previous, formData);
      if (!result?.error) dialog.current?.close();
      // The dialog is gone, and often the row too.
      if (result?.success) toast(result.success);
      return result;
    },
    null
  );

  return (
    <>
      <button
        type="button"
        onClick={() => dialog.current?.showModal()}
        className={`${buttonSecondaryClassName} ${danger ? "text-red-600 dark:text-red-400" : ""}`}
      >
        {label}
      </button>
      <dialog
        ref={dialog}
        aria-labelledby={titleId}
        className="m-auto w-[min(26rem,calc(100vw-2rem))] whitespace-normal rounded-2xl border border-zinc-200 bg-white p-6 text-left text-zinc-900 shadow-2xl backdrop:bg-black/50 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
      >
        <form action={formAction} className="space-y-4">
          {Object.entries(fields).map(([name, value]) => (
            <input key={name} type="hidden" name={name} value={value} />
          ))}
          <h2 id={titleId} className="break-words text-lg font-semibold">
            {question}
          </h2>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">{detail}</p>
          <FormAlert error={state?.error} />
          <div className="flex justify-end gap-3">
            <button
              type="button"
              autoFocus
              onClick={() => dialog.current?.close()}
              className={buttonSecondaryClassName}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={pending}
              className={
                danger
                  ? "rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60"
                  : buttonPrimaryClassName
              }
            >
              {pending ? "Please wait…" : `Yes, ${label.toLowerCase()}`}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
