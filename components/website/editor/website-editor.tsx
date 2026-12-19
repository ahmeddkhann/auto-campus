"use client";

import { useState, useTransition } from "react";

import { saveWebsite } from "@/actions/website";
import { ColorField, Group, TextField } from "@/components/website/editor/fields";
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
  BUILT_IN_SECTIONS,
  DEFAULT_HERO_TEXT,
  SOCIAL_PLATFORMS,
  defaultAboutText,
  type SiteContent,
} from "@/lib/website/content";
import { siteContentSchema } from "@/validations/website";

const VIEWS = [
  { key: "edit", label: "Edit" },
  { key: "preview", label: "Preview" },
] as const;

export function WebsiteEditor({ initial }: { initial: SiteContent }) {
  const [draft, setDraft] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [state, setState] = useState<ActionState>(null);
  const [saving, startSaving] = useTransition();

  /** Smaller screens show one at a time; wide screens show both. */
  const [view, setView] = useState<(typeof VIEWS)[number]["key"]>("edit");

  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);
  useUnsavedWarning(dirty);

  function update(changes: Partial<SiteContent>) {
    setDraft((current) => ({ ...current, ...changes }));
    setState(null);
  }

  function save() {
    const parsed = siteContentSchema.safeParse(draft);
    if (!parsed.success) {
      setState({ error: parsed.error.issues[0]?.message ?? "Please check what you filled in." });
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
            "Could not save. Check your connection, or sign in again in another tab.",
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
          <Group title="Branding">
            <TextField
              label="School name"
              required
              maxLength={200}
              value={draft.name}
              onChange={(name) => update({ name })}
            />
            <TextField
              label="Tagline"
              maxLength={300}
              value={draft.tagline}
              onChange={(tagline) => update({ tagline })}
            />
            <ImageField
              kind="logo"
              label="Logo"
              hint="A square image works best."
              value={draft.logoUrl}
              onChange={(logoUrl) => update({ logoUrl })}
            />
          </Group>

          <Group
            title="Colours"
            hint="Very light or very dark picks are adjusted a little where text needs it."
          >
            <ColorField
              label="Primary colour"
              hint="buttons, icons and headline"
              value={draft.colors.primary}
              onChange={(primary) =>
                update({ colors: { ...draft.colors, primary } })
              }
            />
            <ColorField
              label="Secondary colour"
              hint="blends with the primary colour"
              value={draft.colors.secondary}
              onChange={(secondary) =>
                update({ colors: { ...draft.colors, secondary } })
              }
            />
            <ColorField
              label="Accent colour"
              hint="checkmarks and small labels"
              value={draft.colors.accent}
              onChange={(accent) => update({ colors: { ...draft.colors, accent } })}
            />
          </Group>

          <Group title="Top of the home page">
            <TextField
              label="Intro text"
              rows={3}
              maxLength={500}
              placeholder={DEFAULT_HERO_TEXT}
              value={draft.heroText}
              onChange={(heroText) => update({ heroText })}
            />
            <ImageField
              kind="hero"
              label="Main image"
              hint="Replaces the sample dashboard picture."
              value={draft.heroImageUrl}
              onChange={(heroImageUrl) => update({ heroImageUrl })}
            />
          </Group>

          <Group
            title="Home page sections"
            hint="Switch off the built-in sections you do not need. The admission form stays open either way."
          >
            {BUILT_IN_SECTIONS.map(({ key, label }) => (
              <label key={key} className="flex items-center gap-3 text-sm">
                <input
                  type="checkbox"
                  checked={draft.show[key]}
                  onChange={(e) =>
                    update({
                      show: { ...draft.show, [key]: e.currentTarget.checked },
                    })
                  }
                  className="h-4 w-4 accent-blue-600"
                />
                {label}
              </label>
            ))}
          </Group>

          <Group
            title="Your own sections"
            hint="Shown on the home page in this order, above the admissions band."
          >
            <SectionsField
              sections={draft.sections}
              onChange={(change) => {
                setDraft((current) => ({
                  ...current,
                  sections: change(current.sections),
                }));
                setState(null);
              }}
            />
          </Group>

          <Group title="About page">
            <TextField
              label="About text"
              rows={8}
              maxLength={5000}
              placeholder={defaultAboutText(draft.name)}
              value={draft.aboutText}
              onChange={(aboutText) => update({ aboutText })}
            />
          </Group>

          <Group title="Contact" hint="Shown at the bottom of every page. Empty fields are hidden.">
            <div className="grid gap-4 sm:grid-cols-2">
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
            </div>
            <TextField
              label="Address"
              rows={2}
              maxLength={500}
              value={draft.address}
              onChange={(address) => update({ address })}
            />
          </Group>

          <Group title="Social links" hint="Paste the full link to your page. Empty ones are hidden.">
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
          </Group>

        </div>
        <div
          className={`h-[calc(100dvh-15rem)] min-h-96 xl:sticky xl:top-6 xl:block xl:h-[calc(100dvh-11rem)] ${
            view === "preview" ? "" : "hidden"
          }`}
        >
          <SitePreview site={draft} />
        </div>
      </div>

      <div className="sticky bottom-0 z-10 -mx-4 space-y-3 border-t border-zinc-200 bg-zinc-50/95 px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-t-2xl dark:border-zinc-800 dark:bg-zinc-900/95">
        <FormAlert error={state?.error} success={state?.success} />
        <div className="flex items-center gap-3">
          <button
            type="submit"
            disabled={saving || !dirty}
            className={buttonPrimaryClassName}
          >
            {saving ? "Saving..." : "Save and publish"}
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
              Discard
            </button>
          ) : null}
          <p className="text-sm text-zinc-500">
            {dirty ? "Unsaved changes" : "No changes"}
          </p>
        </div>
      </div>
    </form>
  );
}
