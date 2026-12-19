"use client";

import { useState, useTransition } from "react";

import { tryQuestion } from "@/actions/documents";
import {
  buttonPrimaryClassName,
  cardClassName,
  fieldClassName,
  labelClassName,
} from "@/components/ui/field";
import { FormAlert } from "@/components/ui/form-alert";

/** Shows what the AI would be given, without using the AI. */
export function TryQuestion() {
  const [result, setResult] = useState<Awaited<ReturnType<typeof tryQuestion>> | null>(null);
  const [busy, startTransition] = useTransition();

  return (
    <section className={cardClassName} aria-labelledby="documents-try">
      <h2 id="documents-try" className="text-base font-semibold">
        Try a question
      </h2>
      <p className="mt-1 text-sm text-zinc-500">
        See which parts of your documents the AI would read for a question. This
        costs nothing. For a question in Urdu, the chats also search in English,
        so try it in both.
      </p>
      <form
        className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end"
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          startTransition(async () =>
            setResult(
              await tryQuestion({
                question: String(data.get("question")),
                audience: String(data.get("audience")),
              }).catch(() => ({ error: "There is no connection. Please try again." }))
            )
          );
        }}
      >
        <div className="min-w-0 flex-1">
          <label htmlFor="try-question" className={labelClassName}>
            Question
          </label>
          <input
            id="try-question"
            name="question"
            dir="auto"
            required
            minLength={3}
            maxLength={500}
            placeholder="When is the last day to pay the fees?"
            className={fieldClassName}
          />
        </div>
        <div>
          <label htmlFor="try-audience" className={labelClassName}>
            Asked by
          </label>
          <select id="try-audience" name="audience" className={fieldClassName}>
            <option value="public">A parent</option>
            <option value="admin">An admin</option>
          </select>
        </div>
        <button type="submit" disabled={busy} className={`${buttonPrimaryClassName} shrink-0`}>
          {busy ? "Searching…" : "Search"}
        </button>
      </form>
      <div className="mt-4" aria-live="polite">
        <FormAlert error={result?.error} />
        {result?.data ? (
          result.data.length === 0 ? (
            <p className="text-sm text-zinc-500">
              This person has no documents to get answers from yet.
            </p>
          ) : (
            <ol className="space-y-3">
              {result.data.map((piece) => (
                <li
                  key={piece.id}
                  className="rounded-lg border border-zinc-200 p-3 text-sm dark:border-zinc-800"
                >
                  <p className="font-medium">{piece.title}</p>
                  <p dir="auto" className="mt-1 break-words whitespace-pre-line text-zinc-600 dark:text-zinc-400">
                    {piece.text}
                  </p>
                </li>
              ))}
            </ol>
          )
        ) : null}
      </div>
    </section>
  );
}
