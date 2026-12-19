"use client";

import { Sparkles } from "lucide-react";
import { useState, useTransition } from "react";

import { summariseFinances } from "@/actions/reports";
import { Commentary } from "@/components/reports/commentary";
import { FormAlert } from "@/components/ui/form-alert";
import type { Period } from "@/lib/reports/period";

/** The AI text of the report. It is written only when someone asks for it. */
export function FinanceSummary({ period }: { period: Period }) {
  const [state, setState] = useState<{ text?: string; error?: string }>({});
  const [pending, startTransition] = useTransition();

  return (
    <div className={`space-y-3 ${state.text ? "" : "print:hidden"}`}>
      {state.text ? <Commentary text={state.text} /> : null}
      <FormAlert error={state.error} />
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          startTransition(async () => setState(await summariseFinances(period)))
        }
        className="inline-flex items-center gap-2 rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium hover:bg-zinc-100 disabled:opacity-60 print:hidden"
      >
        <Sparkles className="h-4 w-4" aria-hidden="true" />
        {pending
          ? "Writing the summary…"
          : state.text
            ? "Write it again"
            : "Write a summary with AI"}
      </button>
    </div>
  );
}
