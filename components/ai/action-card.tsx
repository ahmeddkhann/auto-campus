"use client";

import { useRef, useState, useTransition } from "react";

import { cancelAiAction, confirmAiAction } from "@/actions/ai-actions";
import {
  buttonPrimaryClassName,
  buttonSecondaryClassName,
  fieldClassName,
  labelClassName,
} from "@/components/ui/field";
import { FormAlert } from "@/components/ui/form-alert";
import type { ActionState } from "@/lib/utils/action-state";
import type { ActionView } from "@/lib/ai/action-view";

const VISIBLE_ITEMS = 8;

/** Shows what the AI wants to do. Only a click on Confirm makes it happen. */
export function ActionCard({
  action,
  onDone,
}: {
  action: ActionView;
  /** Called with the outcome, so a chat can go on from there. */
  onDone?: (outcome: NonNullable<ActionState>) => void;
}) {
  const { id, preview, secret } = action;
  const [outcome, setOutcome] = useState<ActionState>(
    action.message
      ? action.status === "done"
        ? { success: action.message }
        : { error: action.message }
      : null
  );
  const [password, setPassword] = useState("");
  const [showAll, setShowAll] = useState(false);
  const [busy, startTransition] = useTransition();
  // Stops a second click that comes before the buttons are switched off.
  const decided = useRef(false);

  const items = preview.items ?? [];
  const shown = showAll ? items : items.slice(0, VISIBLE_ITEMS);
  const open = action.status === "proposed" && !outcome;

  function decide(decision: () => Promise<ActionState>) {
    if (decided.current) return;
    decided.current = true;
    startTransition(async () => {
      // Without an answer nobody knows how far it got, so it is not tried again.
      const result = (await decision().catch(() => null)) ?? {
        error: "There was no answer. Check what was saved before trying again.",
      };
      setOutcome(result);
      onDone?.(result);
    });
  }

  return (
    <section
      aria-label={preview.title}
      className="rounded-xl border border-zinc-200 bg-white p-4 text-sm dark:border-zinc-800 dark:bg-zinc-950"
    >
      <h3 className="font-semibold break-words">{preview.title}</h3>

      {preview.details.length > 0 ? (
        <dl className="mt-3 space-y-1.5">
          {preview.details.map(({ label, value, before }) => (
            <div key={label} className="flex flex-col sm:flex-row sm:gap-3">
              <dt className="shrink-0 text-zinc-500 sm:w-36">{label}</dt>
              <dd className="min-w-0 break-words whitespace-pre-wrap">
                {before !== undefined && before !== value ? (
                  <>
                    <span className="text-zinc-500 line-through">{before}</span>{" "}
                    <span aria-hidden="true">→</span>{" "}
                  </>
                ) : null}
                {value}
              </dd>
            </div>
          ))}
        </dl>
      ) : null}

      {items.length > 0 ? (
        <>
          <ul className="mt-3 list-disc space-y-1 pl-5">
            {shown.map((item, index) => (
              <li key={index} className="break-words">
                {item}
              </li>
            ))}
          </ul>
          {items.length > VISIBLE_ITEMS ? (
            <button
              type="button"
              onClick={() => setShowAll(!showAll)}
              className="mt-2 font-medium text-blue-600 hover:underline dark:text-blue-400"
            >
              {showAll ? "Show fewer" : `Show all ${items.length}`}
            </button>
          ) : null}
        </>
      ) : null}

      {preview.warning && open ? (
        <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
          {preview.warning}
        </p>
      ) : null}

      {open ? (
        <form
          className="mt-4 space-y-3"
          onSubmit={(event) => {
            event.preventDefault();
            decide(() => confirmAiAction(id, secret ? password : undefined));
          }}
        >
          {secret ? (
            <div>
              <label htmlFor={`secret-${id}`} className={labelClassName}>
                {secret.label}
              </label>
              <input
                id={`secret-${id}`}
                type="password"
                autoComplete="new-password"
                required
                minLength={secret.minLength}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className={fieldClassName}
              />
              <p className="mt-1 text-xs text-zinc-500">
                The AI never sees this.
              </p>
            </div>
          ) : null}
          <div className="flex gap-3">
            <button type="submit" disabled={busy} className={buttonPrimaryClassName}>
              {busy ? "Working…" : "Confirm"}
            </button>
            <button
              type="button"
              disabled={busy}
              className={buttonSecondaryClassName}
              onClick={() => decide(() => cancelAiAction(id))}
            >
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <div className="mt-3">
          <FormAlert error={outcome?.error} success={outcome?.success} />
        </div>
      )}
    </section>
  );
}
