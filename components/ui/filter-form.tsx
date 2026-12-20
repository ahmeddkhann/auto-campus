"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useEffectEvent, useRef, useTransition } from "react";

const TYPING_PAUSE_MS = 500;

/**
 * The filters above a list. They apply as soon as something is picked or
 * typed, so there is no button. The choices are kept in the address.
 */
export function FilterForm({
  className,
  children,
}: {
  /** The columns of the form. */
  className: string;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const current = useSearchParams().toString();
  const [pending, startTransition] = useTransition();
  const form = useRef<HTMLFormElement>(null);
  const applied = useRef(current);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const applyEarly = useEffectEvent(apply);
  useEffect(() => {
    applyEarly(); // Something may be picked before the page has fully loaded.
    return () => clearTimeout(timer.current);
  }, []);

  // Another link to this page, such as the one in the menu, changed the filters.
  useEffect(() => {
    if (pending || current === applied.current) return;
    applied.current = current;
    const params = new URLSearchParams(current);
    for (const field of form.current?.elements ?? []) {
      if (field instanceof HTMLSelectElement) {
        field.value = params.get(field.name) ?? "";
        // A list without an empty choice starts at its first one.
        if (field.selectedIndex < 0) field.selectedIndex = 0;
      } else if (field instanceof HTMLInputElement && field.type === "checkbox") {
        field.checked = params.get(field.name) === field.value;
      } else if (field instanceof HTMLInputElement && field.type !== "hidden") {
        field.value = params.get(field.name) ?? "";
      }
    }
  }, [current, pending]);

  function apply() {
    clearTimeout(timer.current);
    if (!form.current?.reportValidity()) return;
    const params = new URLSearchParams();
    for (const [name, value] of new FormData(form.current)) {
      if (typeof value === "string" && value.trim()) params.set(name, value);
    }
    const next = params.toString();
    if (next === applied.current) return;
    applied.current = next;
    startTransition(() =>
      router.replace(next ? `${pathname}?${next}` : pathname, { scroll: false })
    );
  }

  return (
    <form
      ref={form}
      role="search"
      aria-busy={pending}
      className={`rounded-2xl border border-zinc-200 bg-white p-4 transition-opacity dark:border-zinc-800 dark:bg-zinc-950 ${
        pending ? "opacity-60" : ""
      } ${className}`}
      onSubmit={(event) => {
        event.preventDefault();
        apply();
      }}
      onChange={({ target }) => {
        clearTimeout(timer.current);
        const typed =
          target instanceof HTMLInputElement && target.type !== "checkbox";
        if (typed) timer.current = setTimeout(apply, TYPING_PAUSE_MS);
        else apply();
      }}
    >
      {children}
    </form>
  );
}
