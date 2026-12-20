"use client";

import { useState } from "react";

import { labelClassName } from "@/components/ui/field";
import { AUDIENCE_LABELS, AUDIENCES, type Audience } from "@/lib/documents/limits";

const HELP: Record<Audience, string> = {
  admin: "Only the admin chat uses it. Good for staff rules.",
  public: "Parents and website visitors get answers from it.",
};

/** The choice between the two kinds. Public asks for one more look. */
export function AudienceFields({ start = "admin" }: { start?: Audience }) {
  const [audience, setAudience] = useState(start);

  return (
    <fieldset>
      <legend className={labelClassName}>Who may get answers from it?</legend>
      <div className="grid gap-3 sm:grid-cols-2">
        {AUDIENCES.map((value) => (
          <label
            key={value}
            className="flex cursor-pointer items-start gap-3 rounded-xl border border-zinc-200 p-3 text-sm has-checked:border-blue-600 has-checked:bg-blue-50 has-focus-visible:ring-2 has-focus-visible:ring-focus/40 dark:border-zinc-800 dark:has-checked:border-blue-500 dark:has-checked:bg-blue-950/40"
          >
            <input
              type="radio"
              name="audience"
              value={value}
              checked={audience === value}
              onChange={() => setAudience(value)}
              className="mt-0.5 accent-blue-600"
            />
            <span>
              <span className="font-medium">{AUDIENCE_LABELS[value]}</span>
              <span className="block text-zinc-500">{HELP[value]}</span>
            </span>
          </label>
        ))}
      </div>
      {audience === "public" && start !== "public" ? (
        <label className="mt-3 flex items-start gap-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
          <input type="checkbox" required className="mt-0.5 h-4 w-4 shrink-0 accent-blue-600" />
          <span>
            I have read this document. Everything in it may be told to anyone.
          </span>
        </label>
      ) : null}
    </fieldset>
  );
}
