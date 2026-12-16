"use client";

import { useId } from "react";

import { cardClassName, fieldClassName, labelClassName } from "@/components/ui/field";

export function Group({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: React.ReactNode;
}) {
  const id = useId();
  return (
    <section aria-labelledby={id} className={`${cardClassName} space-y-4`}>
      <div>
        <h2 id={id} className="font-semibold">
          {title}
        </h2>
        {hint ? <p className="mt-1 text-sm text-zinc-500">{hint}</p> : null}
      </div>
      {children}
    </section>
  );
}

export function TextField({
  label,
  value,
  onChange,
  rows,
  ...input
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  /** Set for a multi-line box. */
  rows?: number;
  type?: "text" | "email" | "url" | "tel";
  placeholder?: string;
  maxLength?: number;
  required?: boolean;
}) {
  const id = useId();
  const shared = {
    ...input,
    id,
    value,
    className: fieldClassName,
    onChange: (
      e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
    ) => onChange(e.currentTarget.value),
  };
  return (
    <div>
      <label htmlFor={id} className={labelClassName}>
        {label}
      </label>
      {rows ? <textarea {...shared} rows={rows} /> : <input {...shared} />}
    </div>
  );
}

export function ColorField({
  label,
  hint,
  value,
  onChange,
}: {
  label: string;
  hint: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className={labelClassName}>
        {label}
      </label>
      <div className="flex items-center gap-3">
        <input
          id={id}
          type="color"
          value={value}
          aria-describedby={`${id}-hint`}
          onChange={(e) => onChange(e.currentTarget.value)}
          className="h-10 w-16 shrink-0 cursor-pointer rounded-lg border border-zinc-300 dark:border-zinc-700"
        />
        <p id={`${id}-hint`} className="text-xs text-zinc-500">
          <span className="font-mono">{value}</span> · {hint}
        </p>
      </div>
    </div>
  );
}
