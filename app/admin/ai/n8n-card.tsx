"use client";

import { useState, useTransition } from "react";

import { createN8nKey, removeN8nKey } from "@/actions/ai-settings";
import {
  buttonPrimaryClassName,
  buttonSecondaryClassName,
  cardClassName,
} from "@/components/ui/field";
import { FormAlert } from "@/components/ui/form-alert";

/** The secret key that lets n8n reach this app. */
export function N8nCard({
  lastFour,
  lastUsed,
  site,
}: {
  lastFour?: string;
  lastUsed?: string;
  site: string;
}) {
  const [result, setResult] = useState<Awaited<ReturnType<typeof createN8nKey>>>(null);
  const [copied, setCopied] = useState(false);
  const [busy, startTransition] = useTransition();

  function run(work: typeof createN8nKey, question?: string) {
    if (question && !window.confirm(question)) return;
    startTransition(async () => {
      setCopied(false);
      setResult(
        await work().catch(() => ({ error: "There is no connection. Please try again." }))
      );
    });
  }

  return (
    <section className={cardClassName} aria-labelledby="n8n">
      <h2 id="n8n" className="text-base font-semibold">
        WhatsApp through n8n
      </h2>
      <p className="mt-1 text-sm text-zinc-500">
        n8n passes WhatsApp messages to this app and sends the answers back. It
        needs this key. The setup is described in docs/n8n/setup.md.
      </p>
      <dl className="mt-4 space-y-2 text-sm">
        {[
          ["Key", lastFour ? `Ends in ${lastFour}` : "None yet"],
          ["Last used", lastFour ? (lastUsed ?? "Never") : "—"],
          ["WhatsApp messages", `${site}/api/webhooks/whatsapp`],
          ["Tools", `${site}/api/webhooks/tools`],
        ].map(([label, value]) => (
          <div key={label} className="flex flex-col sm:flex-row sm:gap-3">
            <dt className="shrink-0 text-zinc-500 sm:w-40">{label}</dt>
            <dd className="min-w-0 break-all">{value}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-4 space-y-3">
        <FormAlert error={result?.error} success={result?.success} />
        {result?.key ? (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <code className="min-w-0 flex-1 rounded-lg bg-zinc-100 px-3 py-2 text-sm break-all dark:bg-zinc-900">
              {result.key}
            </code>
            <button
              type="button"
              className={buttonSecondaryClassName}
              onClick={() =>
                void navigator.clipboard.writeText(result.key!).then(
                  () => setCopied(true),
                  () => {} // The key can still be selected by hand.
                )
              }
            >
              {copied ? "Copied" : "Copy"}
            </button>
          </div>
        ) : null}
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            disabled={busy}
            className={buttonPrimaryClassName}
            onClick={() =>
              run(
                createN8nKey,
                lastFour &&
                  "Replace the key? The old one stops working at once, until you put the new one in n8n."
              )
            }
          >
            {busy ? "Working…" : lastFour ? "Replace key" : "Create key"}
          </button>
          {lastFour ? (
            <button
              type="button"
              disabled={busy}
              className={buttonSecondaryClassName}
              onClick={() =>
                run(removeN8nKey, "Remove the key? WhatsApp answers stop until there is a new one.")
              }
            >
              Remove key
            </button>
          ) : null}
        </div>
      </div>
    </section>
  );
}
