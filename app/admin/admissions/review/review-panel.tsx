"use client";

import Link from "next/link";
import { useState, useTransition } from "react";

import { applyDecisions, reviewApplications } from "@/actions/admission-review";
import {
  buttonPrimaryClassName,
  cardClassName,
  fieldClassName,
  labelClassName,
} from "@/components/ui/field";
import { FormAlert } from "@/components/ui/form-alert";
import type { Suggestion } from "@/lib/services/admission-review";

type Outcome = { ok: boolean; message: string };

const CHOICES = [
  { value: "approve", label: "Approve" },
  { value: "reject", label: "Reject" },
  { value: "review", label: "Decide later" },
] as const;

const ADVICE = {
  approve: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300",
  reject: "bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300",
  review: "bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-200",
};

export function ReviewPanel({ classes }: { classes: { id: string; name: string }[] }) {
  const [rows, setRows] = useState<(Suggestion & { advice: Suggestion["decision"] })[]>([]);
  const [left, setLeft] = useState(0);
  const [error, setError] = useState<string>();
  const [outcomes, setOutcomes] = useState(new Map<string, Outcome>());
  const [reviewing, startReview] = useTransition();
  const [saving, startSaving] = useTransition();

  const open = rows.filter((row) => !outcomes.get(row.id)?.ok);
  const approve = open.filter((row) => row.decision === "approve");
  const reject = open.filter((row) => row.decision === "reject");

  function change(id: string, part: Partial<Suggestion>) {
    setRows(rows.map((row) => (row.id === id ? { ...row, ...part } : row)));
  }

  return (
    <>
      <form
        className={`${cardClassName} space-y-4`}
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          startReview(async () => {
            const result = await reviewApplications({
              rules: String(data.get("rules")),
              class_id: String(data.get("class_id")),
            });
            if ("error" in result) return setError(result.error);
            setError(undefined);
            setOutcomes(new Map());
            setLeft(result.left);
            setRows(result.suggestions.map((row) => ({ ...row, advice: row.decision })));
          });
        }}
      >
        <div>
          <label htmlFor="rules" className={labelClassName}>
            Your rules
          </label>
          <textarea
            id="rules"
            name="rules"
            required
            rows={3}
            maxLength={2000}
            placeholder="Approve children who are the right age for the class and have a birth certificate. From Class 6 up, they also need a school report."
            aria-describedby="rules-help"
            className={fieldClassName}
          />
          <p id="rules-help" className="mt-1 text-xs text-zinc-500">
            The AI sees the age, class, previous school and kinds of documents. It
            does not see names, gender or the documents themselves, and refuses rules
            about religion, gender or background.
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-48">
            <label htmlFor="class_id" className={labelClassName}>
              Class
            </label>
            <select id="class_id" name="class_id" className={fieldClassName}>
              <option value="">All classes</option>
              {classes.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </div>
          <button
            type="submit"
            disabled={reviewing || saving}
            className={buttonPrimaryClassName}
          >
            {reviewing ? "Reviewing…" : "Review waiting applications"}
          </button>
        </div>
        <FormAlert error={error} />
      </form>

      {rows.length > 0 ? (
        <section className="space-y-3" aria-label="Suggestions">
          {left > 0 ? (
            <p className="text-sm text-zinc-500">
              These are the {rows.length} oldest. {left} more are waiting for the next
              round.
            </p>
          ) : null}
          <ul className="space-y-3">
            {rows.map((row) => {
              const outcome = outcomes.get(row.id);
              return (
                <li key={row.id} className={`${cardClassName} space-y-3 text-sm`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="min-w-0 break-words">
                      <Link
                        href={`/admin/admissions/${row.id}`}
                        target="_blank"
                        className="font-semibold text-blue-600 hover:underline dark:text-blue-400"
                      >
                        {row.name}
                      </Link>{" "}
                      <span className="text-zinc-500">
                        {row.class} · {row.age === null ? "age unknown" : `age ${row.age}`}
                      </span>
                    </p>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${ADVICE[row.advice]}`}
                    >
                      {row.advice === "review"
                        ? "Please check this yourself"
                        : `AI suggests: ${row.advice}`}
                    </span>
                  </div>
                  <p>{row.reason}</p>
                  {outcome?.ok ? null : (
                    <fieldset disabled={saving} className="flex flex-wrap items-end gap-3">
                      <legend className="sr-only">Decision for {row.name}</legend>
                      <div className="flex flex-wrap gap-x-4 gap-y-2 py-2">
                        {CHOICES.map(({ value, label }) => (
                          <label key={value} className="flex items-center gap-1.5">
                            <input
                              type="radio"
                              name={`decision-${row.id}`}
                              checked={row.decision === value}
                              onChange={() => change(row.id, { decision: value })}
                            />
                            {label}
                          </label>
                        ))}
                      </div>
                      {row.decision === "approve" ? (
                        <>
                          <label className="text-xs text-zinc-500">
                            Section
                            <select
                              value={row.section_id}
                              onChange={(event) =>
                                change(row.id, { section_id: event.target.value })
                              }
                              className={`${fieldClassName} text-foreground`}
                            >
                              <option value="">Pick one</option>
                              {row.sections.map((section) => (
                                <option key={section.id} value={section.id}>
                                  {section.label}
                                </option>
                              ))}
                            </select>
                          </label>
                          <label className="text-xs text-zinc-500">
                            Roll number
                            <input
                              value={row.roll_number}
                              onChange={(event) =>
                                change(row.id, { roll_number: event.target.value })
                              }
                              className={`${fieldClassName} text-foreground`}
                            />
                          </label>
                        </>
                      ) : null}
                      {row.decision === "reject" ? (
                        <label className="min-w-60 flex-1 text-xs text-zinc-500">
                          Reason to save
                          <input
                            value={row.reason}
                            onChange={(event) => change(row.id, { reason: event.target.value })}
                            className={`${fieldClassName} text-foreground`}
                          />
                        </label>
                      ) : null}
                    </fieldset>
                  )}
                  <FormAlert
                    error={outcome && !outcome.ok ? outcome.message : undefined}
                    success={outcome?.ok ? outcome.message : undefined}
                  />
                </li>
              );
            })}
          </ul>

          {approve.length + reject.length > 0 ? (
            <div className={`${cardClassName} flex flex-wrap items-center justify-between gap-3`}>
              <p className="text-sm">
                You are about to approve {approve.length} and reject {reject.length}.
              </p>
              <button
                type="button"
                disabled={saving || reviewing}
                className={buttonPrimaryClassName}
                onClick={() =>
                  startSaving(async () => {
                    const result = await applyDecisions([
                      ...approve.map(({ id, section_id, roll_number }) => ({
                        decision: "approve" as const, id, section_id, roll_number,
                      })),
                      ...reject.map(({ id, reason }) => ({
                        decision: "reject" as const, id, rejection_reason: reason,
                      })),
                    ]);
                    if ("error" in result) return setError(result.error);
                    setError(undefined);
                    setOutcomes(
                      new Map([
                        ...outcomes,
                        ...result.outcomes.map(
                          ({ id, ...outcome }): [string, Outcome] => [id, outcome]
                        ),
                      ])
                    );
                  })
                }
              >
                {saving ? "Saving…" : "Confirm"}
              </button>
              <FormAlert error={error} />
            </div>
          ) : null}
        </section>
      ) : null}
    </>
  );
}
