"use client";

import { useState, useTransition } from "react";

import { saveWebsite } from "@/actions/website";
import {
  ColorField,
  Part,
  TextField,
  WordsField,
} from "@/components/website/editor/fields";
import { ImageField } from "@/components/website/editor/image-field";
import { SectionsField } from "@/components/website/editor/sections-field";
import { Choice, SitePreview } from "@/components/website/editor/site-preview";
import { useUnsavedWarning } from "@/components/website/editor/use-unsaved-warning";
import { FormAlert } from "@/components/ui/form-alert";
import {
  buttonPrimaryClassName,
  buttonSecondaryClassName,
} from "@/components/ui/field";
import type { ActionState } from "@/lib/utils/action-state";
import {
  SOCIAL_PLATFORMS,
  defaultWords,
  type SiteContent,
  type SiteWords,
} from "@/lib/website/content";
import { LANGUAGES, type Language } from "@/lib/website/words";
import { siteContentSchema } from "@/validations/website";

const VIEWS = [
  { key: "edit", label: "Edit" },
  { key: "preview", label: "Preview" },
] as const;

/** Where the boxes that can be refused are. */
const PART_OF: Record<string, string> = {
  name: "brand",
  contactEmail: "contact",
  socialLinks: "social",
};

export function WebsiteEditor({ initial }: { initial: SiteContent }) {
  const [draft, setDraft] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [state, setState] = useState<ActionState>(null);
  const [saving, startSaving] = useTransition();

  /** Smaller screens show one at a time; wide screens show both. */
  const [view, setView] = useState<(typeof VIEWS)[number]["key"]>("edit");

  const [lang, setLang] = useState<Language>("en");
  /** The part that is open: a section id, or one of the names used below. */
  const [open, setOpen] = useState("hero");

  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);
  useUnsavedWarning(dirty);

  function update(changes: Partial<SiteContent>) {
    setDraft((current) => ({ ...current, ...changes }));
    setState(null);
  }

  const part = (id: string) => ({
    open: open === id,
    onToggle: () => setOpen(open === id ? "" : id),
  });
  const defaults = defaultWords(
    (lang === "ur" && draft.ur.name) || draft.name,
    lang
  );

  const word = <Key extends keyof SiteWords>(name: Key) => ({
    name,
    lang,
    from: draft,
    fallback: defaults[name],
    onChange: update,
  });

  function save() {
    const parsed = siteContentSchema.safeParse(draft);
    if (!parsed.success) {
      const [issue] = parsed.error.issues;
      const [field, index] = issue.path;
      setState({ error: issue.message });
      // Opens the part that needs attention.
      setOpen(
        field === "sections"
          ? (draft.sections[Number(index)]?.id ?? "")
          : (PART_OF[String(field)] ?? open)
      );
      setView("edit");
      return;
    }
    startSaving(async () => {
      try {
        const result = await saveWebsite(parsed.data);
        setState(result);
        if (result?.success) setSaved(draft);
      } catch {
        setState({
          error:
            "This could not be saved. Please check your internet. If that does not help, sign in again in another tab.",
        });
      }
    });
  }

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
      className="mx-auto max-w-3xl space-y-4 xl:max-w-none"
    >
      <div className="xl:hidden">
        <Choice label="View" options={VIEWS} value={view} onChange={setView} />
      </div>

      <div className="xl:grid xl:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] xl:items-start xl:gap-6">
        <div className={`space-y-4 xl:block ${view === "edit" ? "" : "hidden"}`}>
          <div className="space-y-2 rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-950">
            <Choice
              label="Language you are editing"
              options={LANGUAGES}
              value={lang}
              onChange={setLang}
            />
            <p className="text-sm text-zinc-500">
              {lang === "en"
                ? "You are editing the English words. Press اردو to write the Urdu ones."
                : "You are editing the Urdu words. Where a box is empty, visitors see the English words."}
            </p>
          </div>

          <Part title="School name, logo and colours" {...part("brand")}>
            <WordsField {...word("name")} label="School name" maxLength={200} required />
            <WordsField {...word("tagline")} label="Short line about the school" maxLength={300} />
            <ImageField
              kind="logo"
              label="Logo"
              hint="A square picture works best."
              value={draft.logoUrl}
              onChange={(logoUrl) => update({ logoUrl })}
            />
            <ColorField
              label="Main colour"
              hint="Buttons, icons and the big school name"
              value={draft.colors.primary}
              onChange={(primary) =>
                update({ colors: { ...draft.colors, primary } })
              }
            />
            <ColorField
              label="Second colour"
              hint="Blends with the main colour"
              value={draft.colors.secondary}
              onChange={(secondary) =>
                update({ colors: { ...draft.colors, secondary } })
              }
            />
            <ColorField
              label="Small details colour"
              hint="Check marks and small labels"
              value={draft.colors.accent}
              onChange={(accent) => update({ colors: { ...draft.colors, accent } })}
            />
            <p className="text-sm text-zinc-500">
              Very light or very dark colours are changed a little where text
              would be hard to read.
            </p>
          </Part>

          <h2 className="px-1 pt-2 text-sm font-semibold text-zinc-500">
            Home page, from top to bottom
          </h2>
          <Part title="Top of the home page" {...part("hero")}>
            <WordsField {...word("heroText")} label="Welcome text" rows={4} maxLength={500} />
            <WordsField {...word("heroButton")} label="First button (opens the admission form)" maxLength={60} />
            <WordsField {...word("heroSecondButton")} label="Second button (opens the sign in page)" maxLength={60} />
            <ImageField
              kind="hero"
              label="Main picture"
              hint="A photo of your school. Without one, visitors see a drawing."
              value={draft.heroImageUrl}
              onChange={(heroImageUrl) => update({ heroImageUrl })}
            />
          </Part>
          <SectionsField
            sections={draft.sections}
            lang={lang}
            open={open}
            onOpen={setOpen}
            onChange={(change) => {
              setDraft((current) => ({
                ...current,
                sections: change(current.sections),
              }));
              setState(null);
            }}
          />

          <h2 className="px-1 pt-2 text-sm font-semibold text-zinc-500">
            Other parts
          </h2>
          <Part title="About page" {...part("about")}>
            <WordsField {...word("aboutText")} label="About your school" rows={8} maxLength={5000} />
          </Part>
          <Part
            title="Contact details"
            hint="Shown at the bottom of every page. Empty boxes are not shown."
            {...part("contact")}
          >
            <TextField
              label="Email"
              type="email"
              value={draft.contactEmail}
              onChange={(contactEmail) => update({ contactEmail })}
            />
            <TextField
              label="Phone"
              type="tel"
              maxLength={50}
              value={draft.contactPhone}
              onChange={(contactPhone) => update({ contactPhone })}
            />
            <WordsField {...word("address")} label="Address" rows={2} maxLength={500} />
          </Part>
          <Part
            title="Social media"
            hint="Copy the full link of your page and paste it here. Empty boxes are not shown."
            {...part("social")}
          >
            {SOCIAL_PLATFORMS.map(({ key, label, example }) => (
              <TextField
                key={key}
                label={label}
                type="url"
                placeholder={example}
                value={draft.socialLinks[key]}
                onChange={(url) =>
                  update({ socialLinks: { ...draft.socialLinks, [key]: url } })
                }
              />
            ))}
          </Part>
        </div>
        <div
          className={`h-[calc(100dvh-15rem)] min-h-96 xl:sticky xl:top-6 xl:block xl:h-[calc(100dvh-11rem)] ${
            view === "preview" ? "" : "hidden"
          }`}
        >
          <SitePreview
            site={draft}
            lang={lang}
            part={open}
            onPick={(id) => {
              setOpen(id);
              setView("edit");
            }}
          />
        </div>
      </div>

      <div className="sticky bottom-0 z-10 -mx-4 space-y-3 border-t border-zinc-200 bg-zinc-50/95 px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-t-2xl dark:border-zinc-800 dark:bg-zinc-900/95">
        <FormAlert error={state?.error} success={state?.success} />
        {/* Above the buttons: on phones the chat button covers the right side. */}
        <p className="text-sm text-zinc-500">
          {dirty ? "Not saved yet. Visitors still see the old website." : "Everything is saved."}
        </p>
        <div className="flex items-center gap-3">
          <button
            type="submit"
            disabled={saving || !dirty}
            className={buttonPrimaryClassName}
          >
            {saving ? "Saving…" : "Save and publish"}
          </button>
          {dirty && !saving ? (
            <button
              type="button"
              onClick={() => {
                setDraft(saved);
                setState(null);
              }}
              className={buttonSecondaryClassName}
            >
              Undo all
            </button>
          ) : null}
        </div>
      </div>
    </form>
  );
}
