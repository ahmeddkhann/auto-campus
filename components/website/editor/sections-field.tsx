"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, Eye, EyeOff, Plus, Trash2 } from "lucide-react";

import { buttonSecondaryClassName } from "@/components/ui/field";
import { ChoiceField, Part, WordsField } from "@/components/website/editor/fields";
import { ImageField } from "@/components/website/editor/image-field";
import {
  ICONS,
  MAX_CARDS,
  MAX_SECTIONS,
  NO_WORDS,
  SECTION_KINDS,
  SECTION_LAYOUTS,
  isBuiltIn,
  type HomeSection,
  type SectionCard,
  type SectionKind,
} from "@/lib/website/home-sections";
import type { Language } from "@/lib/website/words";

const iconButtonClassName =
  "shrink-0 rounded-lg p-2 text-zinc-600 hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-30 dark:text-zinc-300 dark:hover:bg-zinc-900";

const newId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

function moved<Item extends { id: string }>(list: Item[], id: string, by: -1 | 1) {
  const from = list.findIndex((item) => item.id === id);
  const to = from + by;
  if (from < 0 || to < 0 || to >= list.length) return list;
  const next = [...list];
  [next[from], next[to]] = [next[to], next[from]];
  return next;
}

/**
 * Every part of the home page: edit, hide, move, add and remove. Changes are
 * passed as functions so a slow image upload cannot undo edits made meanwhile.
 */
export function SectionsField({
  sections,
  lang,
  open,
  onOpen,
  onChange,
}: {
  sections: HomeSection[];
  lang: Language;
  /** The part that is open in the editor. */
  open: string;
  onOpen: (id: string) => void;
  onChange: (change: (sections: HomeSection[]) => HomeSection[]) => void;
}) {
  const [kind, setKind] = useState<SectionKind>("text");

  function edit(id: string, changes: Partial<HomeSection>) {
    onChange((list) =>
      list.map((item) => (item.id === id ? { ...item, ...changes } : item))
    );
  }

  function add() {
    const id = newId();
    onChange((list) =>
      list.length < MAX_SECTIONS
        ? [
            ...list,
            {
              ...NO_WORDS,
              id,
              kind,
              title: "New section",
              visible: true,
              layout: "text",
              imageUrl: "",
              cards: kind === "text" ? [] : [newCard()],
              ur: NO_WORDS,
            },
          ]
        : list
    );
    onOpen(id);
  }

  return (
    <>
      {sections.map((section, index) => {
        const name = section.title || "New section";
        return (
          <Part
            key={section.id}
            title={name}
            open={open === section.id}
            onToggle={() => onOpen(open === section.id ? "" : section.id)}
            hidden={!section.visible}
            tools={
              <>
                <button
                  type="button"
                  aria-label={section.visible ? `Hide ${name}` : `Show ${name}`}
                  title={section.visible ? "Hide from visitors" : "Show to visitors"}
                  onClick={() => edit(section.id, { visible: !section.visible })}
                  className={iconButtonClassName}
                >
                  {section.visible ? (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
                <button
                  type="button"
                  aria-label={`Move ${name} up`}
                  title="Move up"
                  disabled={index === 0}
                  onClick={() => onChange((list) => moved(list, section.id, -1))}
                  className={iconButtonClassName}
                >
                  <ArrowUp className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label={`Move ${name} down`}
                  title="Move down"
                  disabled={index === sections.length - 1}
                  onClick={() => onChange((list) => moved(list, section.id, 1))}
                  className={iconButtonClassName}
                >
                  <ArrowDown className="h-4 w-4" aria-hidden="true" />
                </button>
              </>
            }
          >
            <SectionFields
              section={section}
              lang={lang}
              onChange={(changes) => edit(section.id, changes)}
              onCards={(change) =>
                onChange((list) =>
                  list.map((item) =>
                    item.id === section.id
                      ? { ...item, cards: change(item.cards) }
                      : item
                  )
                )
              }
            />
            {isBuiltIn(section.id) ? null : (
              <button
                type="button"
                onClick={() => {
                  if (!window.confirm(`Remove the section "${name}"?`)) return;
                  onChange((list) => list.filter(({ id }) => id !== section.id));
                  onOpen("");
                }}
                className={`${buttonSecondaryClassName} inline-flex items-center gap-2 text-red-600 dark:text-red-400`}
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                Remove this section
              </button>
            )}
          </Part>
        );
      })}

      {sections.length < MAX_SECTIONS ? (
        <div className="space-y-3 rounded-2xl border border-dashed border-zinc-300 p-5 dark:border-zinc-700">
          <ChoiceField
            label="Add a new section"
            options={SECTION_KINDS}
            value={kind}
            onChange={setKind}
          />
          <button
            type="button"
            onClick={add}
            className={`${buttonSecondaryClassName} inline-flex items-center gap-2`}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add section
          </button>
        </div>
      ) : (
        <p className="text-sm text-zinc-500">
          The home page can have up to {MAX_SECTIONS} sections.
        </p>
      )}
    </>
  );
}

const newCard = (): SectionCard => ({
  id: newId(),
  icon: "star",
  title: "New card",
  text: "",
  ur: { title: "", text: "" },
});

function SectionFields({
  section,
  lang,
  onChange,
  onCards,
}: {
  section: HomeSection;
  lang: Language;
  onChange: (changes: Partial<HomeSection>) => void;
  onCards: (change: (cards: SectionCard[]) => SectionCard[]) => void;
}) {
  const words = { from: section, lang, onChange } as const;
  const { kind, cards } = section;

  return (
    <>
      {kind === "steps" ? null : (
        <WordsField {...words} name="label" label="Small line above the title" maxLength={60} />
      )}
      <WordsField {...words} name="title" label="Title" maxLength={120} required />
      <WordsField {...words} name="text" label="Text" rows={kind === "text" ? 6 : 3} maxLength={3000} />
      {kind === "steps" ? (
        <WordsField
          {...words}
          name="button"
          label="Button (opens the admission form)"
          maxLength={60}
        />
      ) : null}
      {kind === "text" ? (
        <>
          <ChoiceField
            label="Picture"
            options={SECTION_LAYOUTS}
            value={section.layout}
            onChange={(layout) => onChange({ layout })}
          />
          {section.layout !== "text" ? (
            <ImageField
              kind="section"
              label="Picture file"
              value={section.imageUrl}
              onChange={(imageUrl) => onChange({ imageUrl })}
            />
          ) : null}
        </>
      ) : (
        <div className="space-y-3">
          <h3 className="text-sm font-semibold">
            {kind === "steps" ? "Steps" : "Cards"}
          </h3>
          {cards.map((card, index) => (
            <CardFields
              key={card.id}
              card={card}
              isList={kind === "lists"}
              lang={lang}
              isFirst={index === 0}
              isLast={index === cards.length - 1}
              onChange={(changes) =>
                onCards((list) =>
                  list.map((item) =>
                    item.id === card.id ? { ...item, ...changes } : item
                  )
                )
              }
              onMove={(by) => onCards((list) => moved(list, card.id, by))}
              onRemove={() =>
                onCards((list) => list.filter(({ id }) => id !== card.id))
              }
            />
          ))}
          {cards.length < MAX_CARDS ? (
            <button
              type="button"
              onClick={() => onCards((list) => [...list, newCard()])}
              className={`${buttonSecondaryClassName} inline-flex items-center gap-2`}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              {kind === "steps" ? "Add step" : "Add card"}
            </button>
          ) : null}
        </div>
      )}
    </>
  );
}

function CardFields({
  card,
  isList,
  lang,
  isFirst,
  isLast,
  onChange,
  onMove,
  onRemove,
}: {
  card: SectionCard;
  isList: boolean;
  lang: Language;
  isFirst: boolean;
  isLast: boolean;
  onChange: (changes: Partial<SectionCard>) => void;
  onMove: (by: -1 | 1) => void;
  onRemove: () => void;
}) {
  const name = card.title || "card";
  return (
    <div className="space-y-3 rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
      <WordsField from={card} lang={lang} onChange={onChange} name="title" label="Title" maxLength={120} required />
      <WordsField
        from={card}
        lang={lang}
        onChange={onChange}
        name="text"
        label={isList ? "Points, one on each line" : "Text"}
        rows={isList ? 4 : 2}
        maxLength={600}
      />
      <div className="flex items-end gap-1">
        <div className="min-w-0 flex-1">
          <ChoiceField
            label="Small picture"
            options={ICONS}
            value={card.icon}
            onChange={(icon) => onChange({ icon })}
          />
        </div>
        <button type="button" aria-label={`Move ${name} up`} title="Move up" disabled={isFirst} onClick={() => onMove(-1)} className={iconButtonClassName}>
          <ArrowUp className="h-4 w-4" aria-hidden="true" />
        </button>
        <button type="button" aria-label={`Move ${name} down`} title="Move down" disabled={isLast} onClick={() => onMove(1)} className={iconButtonClassName}>
          <ArrowDown className="h-4 w-4" aria-hidden="true" />
        </button>
        <button type="button" aria-label={`Remove ${name}`} title="Remove" onClick={onRemove} className={`${iconButtonClassName} text-red-600! dark:text-red-400!`}>
          <Trash2 className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
