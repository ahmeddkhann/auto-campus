"use client";

import { useId } from "react";
import { ChevronDown } from "lucide-react";

import { cardClassName, fieldClassName, labelClassName } from "@/components/ui/field";
import { dirOf, type Language } from "@/lib/website/words";

/** One part of the website in the editor. A click on its name opens it. */
export function Part({
  title,
  hint,
  open,
  onToggle,
  hidden,
  tools,
  children,
}: {
  title: string;
  hint?: string;
  open: boolean;
  onToggle: () => void;
  /** Says that visitors do not see this part. */
  hidden?: boolean;
  /** Buttons that stay visible while the part is closed. */
  tools?: React.ReactNode;
  children: React.ReactNode;
}) {
  const id = useId();
  return (
    <section className={`${cardClassName} p-0!`}>
      <div className="flex items-center gap-2 p-2">
        <h2 className="min-w-0 flex-1">
          <button
            type="button"
            aria-expanded={open}
            aria-controls={id}
            onClick={onToggle}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left hover:bg-zinc-100 dark:hover:bg-zinc-900"
          >
            <ChevronDown
              className={`h-4 w-4 shrink-0 text-zinc-500 transition ${open ? "" : "-rotate-90"}`}
              aria-hidden="true"
            />
            <span className="min-w-0 flex-1">
              <span
                dir="auto"
                className={`block truncate font-semibold ${hidden ? "text-zinc-500" : ""}`}
              >
                {title}
              </span>
              {hidden ? (
                <span className="text-xs text-zinc-500">Hidden from visitors</span>
              ) : null}
            </span>
          </button>
        </h2>
        {tools}
      </div>
      <div
        id={id}
        hidden={!open}
        className="space-y-4 border-t border-zinc-200 p-5 dark:border-zinc-800"
      >
        {hint ? <p className="text-sm text-zinc-500">{hint}</p> : null}
        {open ? children : null}
      </div>
    </section>
  );
}

export function TextField({
  label,
  value,
  onChange,
  rows,
  lang = "en",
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
  lang?: Language;
}) {
  const id = useId();
  const shared = {
    ...input,
    id,
    value,
    lang,
    dir: dirOf(lang),
    className: `${fieldClassName} ${lang === "ur" ? "urdu" : ""}`,
    onChange: (
      e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
    ) => onChange(e.currentTarget.value),
  };
  return (
    <div>
      <label htmlFor={id} className={labelClassName}>
        {label}
        {lang === "ur" ? (
          <span className="font-normal text-zinc-500"> (in Urdu)</span>
        ) : null}
      </label>
      {rows ? <textarea {...shared} rows={rows} /> : <input {...shared} />}
    </div>
  );
}

/**
 * A text that exists in both languages. It shows the one being edited. An empty
 * Urdu box shows the English words as a hint, because visitors see those.
 */
export function WordsField<
  Item extends { ur: object },
  Key extends keyof Item["ur"] & keyof Item & string,
>({
  from,
  name,
  lang,
  fallback = "",
  onChange,
  ...field
}: {
  from: Item;
  name: Key;
  lang: Language;
  /** What visitors see when both boxes are empty. */
  fallback?: string;
  onChange: (changes: Partial<Item>) => void;
  label: string;
  rows?: number;
  maxLength?: number;
  required?: boolean;
}) {
  const english = String(from[name]);
  const urdu = String((from.ur as Item["ur"])[name as keyof Item["ur"]]);
  return (
    <TextField
      {...field}
      lang={lang}
      required={field.required && lang === "en"}
      value={lang === "ur" ? urdu : english}
      placeholder={lang === "ur" ? english || fallback : fallback}
      onChange={(value) =>
        onChange(
          (lang === "ur"
            ? { ur: { ...from.ur, [name]: value } }
            : { [name]: value }) as Partial<Item>
        )
      }
    />
  );
}

export function ChoiceField<Key extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: ReadonlyArray<{ key: Key; label: string }>;
  value: Key;
  onChange: (value: Key) => void;
}) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className={labelClassName}>
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.currentTarget.value as Key)}
        className={fieldClassName}
      >
        {options.map((option) => (
          <option key={option.key} value={option.key}>
            {option.label}
          </option>
        ))}
      </select>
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
          {hint}
        </p>
      </div>
    </div>
  );
}
