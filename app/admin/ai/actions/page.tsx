import { connection } from "next/server";

import { ActionCard } from "@/components/ai/action-card";
import { cardClassName } from "@/components/ui/field";
import { showAction } from "@/lib/ai/show-action";
import { textAt } from "@/lib/ai/tools/records";
import { listAiActions } from "@/lib/dal/ai";
import { verifySession } from "@/lib/dal/auth";

export const instant = false;

const SOURCES: Record<string, string> = {
  admin_chat: "Admin chat",
  teacher_chat: "Teacher chat",
  admission_review: "Admission review",
  webhook: "n8n",
};

const STATUS: Record<string, { label: string; className: string }> = {
  done: { label: "Done", className: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300" },
  failed: { label: "Failed", className: "bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300" },
  running: { label: "Unclear", className: "bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-200" },
  cancelled: { label: "Cancelled", className: "bg-zinc-100 text-zinc-600 dark:bg-zinc-900 dark:text-zinc-300" },
  expired: { label: "Expired", className: "bg-zinc-100 text-zinc-600 dark:bg-zinc-900 dark:text-zinc-300" },
};

const when = (value: string) =>
  new Date(value).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" });

export default async function AiActionsPage() {
  await connection(); // Whether an action expired depends on the time.
  const [{ profile }, rows] = await Promise.all([verifySession(), listAiActions()]);
  const actions = rows.map((row) => ({ row, view: showAction(row) }));
  // Only the person who asked may confirm; what n8n asked for is open to all.
  const waiting = actions.filter(
    ({ row, view }) =>
      view.status === "proposed" &&
      (!row.requested_by || row.requested_by === profile?.id)
  );

  return (
    <div className="space-y-6">
      <p className="text-sm text-zinc-500">
        Everything the AI asked to change, who asked, and what came of it. The
        newest 100 are shown.
      </p>

      {waiting.length > 0 ? (
        <section className="space-y-3" aria-labelledby="waiting">
          <h2 id="waiting" className="text-base font-semibold">
            Waiting for you
          </h2>
          {waiting.map(({ view }) => (
            <ActionCard key={view.id} action={view} />
          ))}
        </section>
      ) : null}

      <section className={cardClassName} aria-labelledby="log">
        <h2 id="log" className="text-base font-semibold">
          AI requests
        </h2>
        {actions.length === 0 ? (
          <p className="mt-3 text-sm text-zinc-500">
            The AI has not asked to change anything yet.
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-zinc-100 dark:divide-zinc-900">
            {actions.map(({ row, view }) => {
              const status = STATUS[view.status] ?? {
                label: "Waiting",
                className: "bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300",
              };
              const decider = textAt(row, "decider.full_name");
              return (
                <li key={row.id} className="py-3 text-sm">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <p className="min-w-0 font-medium break-words">
                      {view.preview.title}
                    </p>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${status.className}`}
                    >
                      {status.label}
                    </span>
                  </div>
                  <p className="mt-1 text-zinc-500">
                    {when(row.created_at)} · {SOURCES[row.source] ?? row.source}
                    {" · asked by "}
                    {textAt(row, "requester.full_name") || "n8n"}
                    {decider ? ` · decided by ${decider}` : ""}
                  </p>
                  {view.message ? <p className="mt-1">{view.message}</p> : null}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
