"use client";

import { useId } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";

import {
  buttonSecondaryClassName,
  fieldClassName,
  labelClassName,
} from "@/components/ui/field";
import { TextField } from "@/components/website/editor/fields";
import { ImageField } from "@/components/website/editor/image-field";
import {
  MAX_SECTIONS,
  SECTION_LAYOUTS,
  type CustomSection,
  type SectionLayout,
} from "@/lib/website/content";

const iconButtonClassName =
  "rounded-lg border border-zinc-300 p-2 hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-40 dark:border-zinc-700 dark:hover:bg-zinc-900";

/**
 * Add, edit, reorder and remove home page sections. Changes are passed as
 * functions so a slow image upload cannot undo edits made in the meantime.
 */
export function SectionsField({
  sections,
  onChange,
}: {
  sections: CustomSection[];
  onChange: (change: (sections: CustomSection[]) => CustomSection[]) => void;
}) {
  function edit(id: string, changes: Partial<CustomSection>) {
    onChange((list) =>
      list.map((item) => (item.id === id ? { ...item, ...changes } : item))
    );
  }

  function move(id: string, by: -1 | 1) {
    onChange((list) => {
      const from = list.findIndex((item) => item.id === id);
      const to = from + by;
      if (from < 0 || to < 0 || to >= list.length) return list;
      const next = [...list];
      [next[from], next[to]] = [next[to], next[from]];
      return next;
    });
  }

  function add() {
    const section: CustomSection = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      title: "",
      text: "",
      imageUrl: "",
      layout: "text",
    };
    onChange((list) =>
      list.length < MAX_SECTIONS ? [...list, section] : list
    );
  }

  return (
    <div className="space-y-4">
      {sections.length > 0 ? (
        <ol className="space-y-4">
          {sections.map((section, index) => (
            <li
              key={section.id}
              className="space-y-4 rounded-xl border border-zinc-200 p-4 dark:border-zinc-800"
            >
              <div className="flex items-center gap-2">
                <p className="mr-auto min-w-0 truncate text-sm font-medium">
                  {index + 1}. {section.title || "New section"}
                </p>
                <button
                  type="button"
                  aria-label={`Move section ${index + 1} up`}
                  disabled={index === 0}
                  onClick={() => move(section.id, -1)}
                  className={iconButtonClassName}
                >
                  <ArrowUp className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label={`Move section ${index + 1} down`}
                  disabled={index === sections.length - 1}
                  onClick={() => move(section.id, 1)}
                  className={iconButtonClassName}
                >
                  <ArrowDown className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label={`Remove section ${index + 1}`}
                  onClick={() =>
                    onChange((list) =>
                      list.filter((item) => item.id !== section.id)
                    )
                  }
                  className={`${iconButtonClassName} text-red-600 dark:text-red-400`}
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <TextField
                label="Section title"
                maxLength={120}
                value={section.title}
                onChange={(title) => edit(section.id, { title })}
              />
              <TextField
                label="Section text"
                rows={4}
                maxLength={3000}
                value={section.text}
                onChange={(text) => edit(section.id, { text })}
              />
              <LayoutField
                value={section.layout}
                onChange={(layout) => edit(section.id, { layout })}
              />
              {section.layout !== "text" ? (
                <ImageField
                  kind="section"
                  label="Section image"
                  value={section.imageUrl}
                  onChange={(imageUrl) => edit(section.id, { imageUrl })}
                />
              ) : null}
            </li>
          ))}
        </ol>
      ) : null}

      {sections.length < MAX_SECTIONS ? (
        <button
          type="button"
          onClick={add}
          className={`${buttonSecondaryClassName} inline-flex items-center gap-2`}
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add section
        </button>
      ) : (
        <p className="text-sm text-zinc-500">
          You have reached the limit of {MAX_SECTIONS} sections.
        </p>
      )}
    </div>
  );
}

function LayoutField({
  value,
  onChange,
}: {
  value: SectionLayout;
  onChange: (value: SectionLayout) => void;
}) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className={labelClassName}>
        Layout
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.currentTarget.value as SectionLayout)}
        className={fieldClassName}
      >
        {SECTION_LAYOUTS.map(({ key, label }) => (
          <option key={key} value={key}>
            {label}
          </option>
        ))}
      </select>
    </div>
  );
}
