"use client";

import { Bell } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { TOAST_EVENT } from "@/components/ui/toaster";
import type { Notification } from "@/lib/dal/notifications";

const PANEL = "notifications";

/** What waits for you. Read again on every page, after a save and on return. */
export function NotificationBell() {
  const pathname = usePathname();
  const panel = useRef<HTMLDivElement>(null);
  const [items, setItems] = useState<Notification[] | null>(null);

  useEffect(() => {
    let current = true;
    const load = async () => {
      const list = await fetch("/api/notifications", { cache: "no-store" })
        .then((response) => (response.ok ? response.json() : null))
        .catch(() => null);
      // After a failure, what was there before is better than nothing.
      if (current && Array.isArray(list)) setItems(list);
    };
    void load();
    window.addEventListener("focus", load);
    window.addEventListener(TOAST_EVENT, load);
    return () => {
      current = false;
      window.removeEventListener("focus", load);
      window.removeEventListener(TOAST_EVENT, load);
    };
  }, [pathname]);

  const count = items?.length ?? 0;
  return (
    <>
      <button
        type="button"
        popoverTarget={PANEL}
        aria-label={count ? `Notifications: ${count} waiting` : "Notifications"}
        className="relative rounded-lg border border-zinc-200 p-2 hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-900"
      >
        <Bell className="h-5 w-5" aria-hidden="true" />
        {count ? (
          <span className="absolute -top-1.5 -right-1.5 min-w-5 rounded-full bg-red-600 px-1 text-center text-xs leading-5 font-semibold text-white">
            {count > 9 ? "9+" : count}
          </span>
        ) : null}
      </button>
      <div
        ref={panel}
        id={PANEL}
        popover="auto"
        className="fixed inset-auto top-16 right-4 max-h-[70dvh] w-[min(22rem,calc(100vw-2rem))] overflow-y-auto rounded-2xl border border-zinc-200 bg-white p-4 text-zinc-900 shadow-2xl dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
      >
        <h2 className="text-sm font-semibold">Waiting for you</h2>
        {count ? (
          <ul className="mt-2 divide-y divide-zinc-100 dark:divide-zinc-900">
            {items?.map((item) => (
              <li key={item.id}>
                <Link
                  href={item.href}
                  onClick={() => panel.current?.hidePopover()}
                  className="block py-2.5 text-sm break-words hover:text-blue-600 dark:hover:text-blue-400"
                >
                  {item.text}
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-zinc-500">
            {items ? "Nothing is waiting. Well done!" : "Not loaded yet. Please try again in a moment."}
          </p>
        )}
      </div>
    </>
  );
}
