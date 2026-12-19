"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

const PAUSE_MS = 10_000;

/**
 * Keeps the server working on waiting documents while this page is open, and
 * shows the progress. What is left after that is done by the daily check.
 */
export function KeepWorking({ isPending }: { isPending: boolean }) {
  const router = useRouter();

  useEffect(() => {
    if (!isPending) return;
    const stop = new AbortController();
    const pause = () =>
      new Promise((resolve) => {
        const timer = setTimeout(resolve, PAUSE_MS);
        stop.signal.addEventListener("abort", () => clearTimeout(timer));
      });

    void (async () => {
      while (!stop.signal.aborted) {
        const worked = await fetch("/api/documents/process", {
          method: "POST",
          signal: stop.signal,
        })
          .then((response) => response.json())
          .then((answer) => answer.worked === true)
          .catch(() => false); // No connection: try again after the pause.
        if (stop.signal.aborted) return;
        router.refresh();
        // Nothing to do yet: another tab is on it, or a retry has to wait.
        if (!worked) await pause();
      }
    })();
    return () => stop.abort();
  }, [isPending, router]);

  return isPending ? (
    <p
      role="status"
      className="rounded-lg bg-blue-50 px-3 py-2 text-sm text-blue-800 dark:bg-blue-950/40 dark:text-blue-200"
    >
      A document is being read. Please keep this page open until it is ready.
      If you close it, the work goes on when you open it again, or by itself
      within a day.
    </p>
  ) : null;
}
