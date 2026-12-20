"use client";

import { X } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

import { NOTICE_COOKIE } from "@/lib/utils/notice";

/** Also tells the notifications that something was saved. */
export const TOAST_EVENT = "autocampus-toast";
const MOST = 3;

/** Shows a short message in the corner, on pages that have a `Toaster`. */
export function toast(message: string) {
  window.dispatchEvent(new CustomEvent(TOAST_EVENT, { detail: message }));
}

/** Takes the message that was saved before the app went to another page. */
function takeNotice() {
  const found = document.cookie
    .split("; ")
    .find((part) => part.startsWith(`${NOTICE_COOKIE}=`));
  if (!found) return null;
  document.cookie = `${NOTICE_COOKIE}=; Max-Age=0; path=/`;
  try {
    return decodeURIComponent(found.slice(NOTICE_COOKIE.length + 1));
  } catch {
    return null;
  }
}

export function Toaster() {
  const pathname = usePathname();
  const [toasts, setToasts] = useState<Array<{ id: string; text: string }>>([]);
  const remove = (id: string) =>
    setToasts((old) => old.filter((item) => item.id !== id));

  useEffect(() => {
    const show = (event: Event) => {
      const id = crypto.randomUUID();
      const text = String((event as CustomEvent).detail);
      setToasts((old) => [...old, { id, text }].slice(-MOST));
      // Long messages stay longer.
      setTimeout(() => remove(id), Math.max(5000, text.length * 80));
    };
    window.addEventListener(TOAST_EVENT, show);
    return () => window.removeEventListener(TOAST_EVENT, show);
  }, []);

  useEffect(() => {
    const notice = takeNotice();
    if (notice) toast(notice);
  }, [pathname]);

  return (
    <div
      role="status"
      className="pointer-events-none fixed top-20 right-4 z-50 flex w-[min(22rem,calc(100vw-2rem))] flex-col gap-2 print:hidden"
    >
      {toasts.map(({ id, text }) => (
        <div
          key={id}
          className="pointer-events-auto flex items-start gap-3 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm text-emerald-900 shadow-lg dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-100"
        >
          <span className="min-w-0 flex-1 break-words">{text}</span>
          <button type="button" aria-label="Close message" onClick={() => remove(id)}>
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      ))}
    </div>
  );
}
