"use client";

import { useState, useTransition } from "react";

import { switchDocuments } from "@/actions/documents";
import { FormAlert } from "@/components/ui/form-alert";
import type { ActionState } from "@/lib/utils/action-state";

export function DocumentsSwitch({ on }: { on: boolean }) {
  const [state, setState] = useState<ActionState>(null);
  const [busy, startTransition] = useTransition();

  return (
    <div className="mt-4 space-y-3">
      <label className="flex items-start gap-3 text-sm">
        <input
          type="checkbox"
          checked={on}
          disabled={busy}
          onChange={(event) => {
            const next = event.target.checked;
            startTransition(async () =>
              setState(
                await switchDocuments(next).catch(() => ({
                  error: "There is no connection. Please try again.",
                }))
              )
            );
          }}
          className="mt-0.5 h-4 w-4 shrink-0 accent-blue-600"
        />
        <span>
          <span className="font-medium">
            {busy ? "Saving…" : "Answer from school documents"}
          </span>
          <span className="block text-zinc-500">
            The admin chat uses all documents. The chat for parents and WhatsApp
            use only the public ones.
          </span>
        </span>
      </label>
      <FormAlert error={state?.error} success={state?.success} />
    </div>
  );
}
