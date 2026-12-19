"use client";

import { startTransition, useActionState } from "react";

import { createList } from "@/actions/reports";
import { Commentary } from "@/components/reports/commentary";
import {
  PrintButton,
  PrintSheet,
  SheetTable,
  type School,
} from "@/components/reports/print-sheet";
import {
  buttonPrimaryClassName,
  cardClassName,
  fieldClassName,
  labelClassName,
} from "@/components/ui/field";
import { FormAlert } from "@/components/ui/form-alert";

const EXAMPLES = [
  "All teachers with more than 3 absences this term",
  "Class 8 students scoring below 50% in Maths",
  "Students with overdue fees",
];

export function ListMaker({ school }: { school: School }) {
  const [state, action, pending] = useActionState(createList, null);
  const report = state && "report" in state ? state.report : undefined;

  return (
    <>
      <form
        className={`${cardClassName} space-y-4 print:hidden`}
        // Not `action`, which would empty the form after every request.
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          startTransition(() => action(data));
        }}
      >
        <div>
          <label htmlFor="request" className={labelClassName}>
            Which list do you need?
          </label>
          <textarea
            id="request"
            name="request"
            rows={2}
            required
            maxLength={1000}
            aria-describedby="examples"
            className={fieldClassName}
          />
          <p id="examples" className="mt-1 text-xs text-zinc-500">
            For example: {EXAMPLES.map((example) => `“${example}”`).join(", ")}.
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <div>
            <label htmlFor="from" className={labelClassName}>
              First day (if it matters)
            </label>
            <input id="from" name="from" type="date" className={fieldClassName} />
          </div>
          <div>
            <label htmlFor="to" className={labelClassName}>
              Last day
            </label>
            <input id="to" name="to" type="date" className={fieldClassName} />
          </div>
          <button type="submit" disabled={pending} className={buttonPrimaryClassName}>
            {pending ? "Making the list…" : "Make the list"}
          </button>
        </div>
        <p className="text-xs text-zinc-500">
          For a term, fill in its first and last day. The app does not store terms.
        </p>
      </form>

      {pending ? (
        <p role="status" className="text-sm text-zinc-500">
          This can take up to a minute.
        </p>
      ) : (
        <>
          <FormAlert error={state && "error" in state ? state.error : undefined} />
          {report ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
                <p className="text-sm text-zinc-500">
                  Check the filters below. They show how your request was understood.
                </p>
                <PrintButton fileName={report.title} />
              </div>
              <FormAlert error={report.problem ?? undefined} />
              <PrintSheet
                school={school}
                title={report.title}
                subtitle={`${report.rows.length} ${report.rows.length === 1 ? "row" : "rows"}`}
              >
                <section>
                  <h3 className="font-semibold">Filters used</h3>
                  {report.filters.length > 0 ? (
                    <ul className="mt-1">
                      {report.filters.map(({ label, value }) => (
                        <li key={label}>
                          <span className="text-zinc-600">{label}:</span> {value}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-1">None. This is the full list.</p>
                  )}
                </section>
                {report.commentary ? <Commentary text={report.commentary} /> : null}
                {report.rows.length > 0 ? (
                  <SheetTable columns={report.columns} rows={report.rows} />
                ) : (
                  <p>Nobody matches these filters.</p>
                )}
              </PrintSheet>
            </>
          ) : null}
        </>
      )}
    </>
  );
}
