"use client";

import { useActionState, useState, useTransition } from "react";

import {
  removeProviderKey,
  saveAiSettings,
  saveProviderKey,
  testProvider,
} from "@/actions/ai-settings";
import {
  buttonPrimaryClassName,
  buttonSecondaryClassName,
  cardClassName,
  fieldClassName,
  labelClassName,
} from "@/components/ui/field";
import { FormAlert } from "@/components/ui/form-alert";
import {
  LEVEL_LABELS,
  MODEL_LEVELS,
  PROVIDER_IDS,
  PROVIDERS,
  type ModelLevel,
  type ProviderId,
} from "@/lib/ai/catalogue";
import type { AiSettings } from "@/lib/dal/ai";

type SavedKeys = Partial<Record<ProviderId, { lastFour: string }>>;

const SWITCHES = [
  {
    name: "adminChat",
    label: "Admin chat",
    hint: "An Ask AI button on every page of the admin panel.",
  },
  {
    name: "parentChat",
    label: "Parent chat",
    hint: "A chat button on every page of the public website and on the sign-in pages.",
  },
  {
    name: "whatsapp",
    label: "WhatsApp",
    hint: "Answers parents' WhatsApp messages that arrive through n8n.",
  },
] as const;

const choiceClassName =
  "flex cursor-pointer items-start gap-3 rounded-xl border border-zinc-200 p-3 text-sm has-checked:border-blue-600 has-checked:bg-blue-50 has-focus-visible:ring-2 has-focus-visible:ring-focus/40 dark:border-zinc-800 dark:has-checked:border-blue-500 dark:has-checked:bg-blue-950/40";

export function AiSettingsForm({
  settings,
  savedKeys,
}: {
  settings: AiSettings;
  savedKeys: SavedKeys;
}) {
  const [state, action, saving] = useActionState(saveAiSettings, null);
  const [enabled, setEnabled] = useState(settings.enabled);
  const [provider, setProvider] = useState(settings.provider);
  const [level, setLevel] = useState<ModelLevel>(settings.level);
  // Kept in state so that a refused save does not clear the form.
  const [on, setOn] = useState({
    adminChat: settings.adminChat,
    parentChat: settings.parentChat,
    whatsapp: settings.whatsapp,
  });
  const [limits, setLimits] = useState({
    limitStaff: String(settings.limits.staff),
    limitVisitor: String(settings.limits.visitor),
    limitTotal: String(settings.limits.total),
  });

  return (
    <>
      <form action={action} className="space-y-6">
        <section className={cardClassName} aria-labelledby="ai-switches">
          <h2 id="ai-switches" className="text-base font-semibold">
            Switches
          </h2>
          <label className="mt-4 flex items-start gap-3 text-sm">
            <input
              type="checkbox"
              name="enabled"
              checked={enabled}
              onChange={(event) => {
                const { checked } = event.target;
                setEnabled(checked);
                // Switching AI on shows the chats, unless one was chosen before.
                if (checked && !on.adminChat && !on.parentChat) {
                  setOn({ ...on, adminChat: true, parentChat: true });
                }
              }}
              className="mt-0.5 h-4 w-4 shrink-0 accent-blue-600"
            />
            <span>
              <span className="font-medium">AI features</span>
              <span className="block text-zinc-500">
                The main switch. Off means no AI anywhere, whatever is set below.
                On also shows the Ask AI button to teachers.
              </span>
            </span>
          </label>
          <div className="mt-4 space-y-4 border-l-2 border-zinc-200 pl-4 dark:border-zinc-800">
            {SWITCHES.map((item) => (
              <label key={item.name} className="flex items-start gap-3 text-sm">
                <input
                  type="checkbox"
                  name={item.name}
                  checked={on[item.name]}
                  onChange={(event) =>
                    setOn({ ...on, [item.name]: event.target.checked })
                  }
                  className="mt-0.5 h-4 w-4 shrink-0 accent-blue-600"
                />
                <span>
                  <span className="font-medium">{item.label}</span>
                  <span className="block text-zinc-500">{item.hint}</span>
                </span>
              </label>
            ))}
          </div>
        </section>

        <section className={cardClassName} aria-labelledby="ai-model">
          <h2 id="ai-model" className="text-base font-semibold">
            Provider and model
          </h2>
          <fieldset className="mt-4">
            <legend className={labelClassName}>Provider</legend>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6 lg:gap-2 xl:gap-3">
              {PROVIDER_IDS.map((id) => (
                <label
                  key={id}
                  // Six in a row are narrow on a small laptop.
                  className={`${choiceClassName} lg:flex-col lg:gap-1 lg:p-2 xl:flex-row xl:gap-3 xl:p-3`}
                >
                  <input
                    type="radio"
                    name="provider"
                    value={id}
                    checked={provider === id}
                    onChange={() => setProvider(id)}
                    className="mt-0.5 accent-blue-600"
                  />
                  <span>
                    <span className="font-medium">{PROVIDERS[id].label}</span>
                    <span className="block text-xs text-zinc-500">
                      {savedKeys[id] ? "Key saved" : "No key yet"}
                    </span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          {provider ? (
            <>
              <fieldset className="mt-5">
                <legend className={labelClassName}>Model</legend>
                <div className="grid gap-3 sm:grid-cols-3">
                  {MODEL_LEVELS.map((item) => {
                    const model = PROVIDERS[provider].models[item];
                    return (
                      <label key={item} className={choiceClassName}>
                        <input
                          type="radio"
                          name="level"
                          value={item}
                          checked={level === item}
                          onChange={() => setLevel(item)}
                          className="mt-0.5 accent-blue-600"
                        />
                        <span className="min-w-0">
                          <span className="font-medium">
                            {LEVEL_LABELS[item]}
                          </span>
                          <span className="block text-xs break-words text-zinc-500">
                            {model.id}
                          </span>
                          <span className="block text-xs text-zinc-500">
                            ${model.price.input.toFixed(2)} in / $
                            {model.price.output.toFixed(2)} out per million
                            tokens
                          </span>
                          {model.reads.includes("pdf") ? null : (
                            <span className="block text-xs text-zinc-500">
                              Cannot read PDF files
                            </span>
                          )}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>
              <p className="mt-4 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
                Student data is sent to {PROVIDERS[provider].label} when AI is
                used. Read its terms, make sure the school may share this data,
                and tell parents. {PROVIDERS[provider].note}
              </p>
            </>
          ) : (
            <input type="hidden" name="level" value={level} />
          )}
        </section>

        <section className={cardClassName} aria-labelledby="ai-limits">
          <h2 id="ai-limits" className="text-base font-semibold">
            Limits
          </h2>
          <p className="mt-1 text-sm text-zinc-500">
            The most AI requests in 24 hours. Also set a monthly spending limit
            on your provider&apos;s website.
          </p>
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            {(
              [
                ["limitStaff", "Each staff member"],
                ["limitVisitor", "Each parent or visitor"],
                ["limitTotal", "The whole school"],
              ] as const
            ).map(([name, label]) => (
              <div key={name}>
                <label htmlFor={name} className={labelClassName}>
                  {label}
                </label>
                <input
                  id={name}
                  name={name}
                  type="number"
                  min={0}
                  max={100000}
                  required
                  value={limits[name]}
                  onChange={(event) =>
                    setLimits({ ...limits, [name]: event.target.value })
                  }
                  className={fieldClassName}
                />
              </div>
            ))}
          </div>
        </section>

        <FormAlert error={state?.error} success={state?.success} />
        <button type="submit" disabled={saving} className={buttonPrimaryClassName}>
          {saving ? "Saving…" : "Save settings"}
        </button>
      </form>

      {provider ? (
        <KeyCard
          key={provider}
          provider={provider}
          lastFour={savedKeys[provider]?.lastFour}
        />
      ) : null}
    </>
  );
}

function KeyCard({
  provider,
  lastFour,
}: {
  provider: ProviderId;
  lastFour?: string;
}) {
  const { label, keysUrl } = PROVIDERS[provider];
  const [state, action, saving] = useActionState(saveProviderKey, null);
  const [result, setResult] =
    useState<Awaited<ReturnType<typeof testProvider>>>(null);
  const [busy, startTransition] = useTransition();

  return (
    <section className={cardClassName} aria-labelledby="ai-key">
      <h2 id="ai-key" className="text-base font-semibold">
        {label} API key
      </h2>
      <p className="mt-1 text-sm text-zinc-500">
        {lastFour ? (
          <>
            Saved key ends in{" "}
            <span className="font-mono font-medium">{lastFour}</span>. Saving a
            new one replaces it.
          </>
        ) : (
          <>
            Create a key on{" "}
            <a
              href={keysUrl}
              target="_blank"
              rel="noreferrer"
              className="text-blue-600 underline dark:text-blue-400"
            >
              {label}&apos;s website
            </a>{" "}
            and paste it here.
          </>
        )}{" "}
        It is tried first, stored encrypted and never shown again.
      </p>
      <form action={action} className="mt-4 flex flex-col gap-3 sm:flex-row">
        <input type="hidden" name="provider" value={provider} />
        <input
          name="key"
          type="password"
          required
          autoComplete="off"
          spellCheck={false}
          aria-label={`${label} API key`}
          placeholder="Paste the key"
          className={fieldClassName}
        />
        <button
          type="submit"
          disabled={saving || busy}
          className={`${buttonPrimaryClassName} shrink-0`}
        >
          {saving ? "Trying the key…" : "Try and save key"}
        </button>
      </form>
      <div className="mt-3">
        <FormAlert error={state?.error} success={state?.success} />
      </div>

      {lastFour ? (
        <div className="mt-4 flex flex-wrap gap-3 border-t border-zinc-200 pt-4 dark:border-zinc-800">
          <button
            type="button"
            disabled={busy || saving}
            className={buttonSecondaryClassName}
            onClick={() =>
              startTransition(async () => setResult(await testProvider(provider)))
            }
          >
            {busy ? "Working…" : "Test all three models"}
          </button>
          <button
            type="button"
            disabled={busy || saving}
            className="rounded-lg px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50 disabled:opacity-60 dark:text-red-400 dark:hover:bg-red-950/40"
            onClick={() => {
              if (!window.confirm(`Remove the saved ${label} key?`)) return;
              startTransition(async () =>
                setResult(await removeProviderKey(provider))
              );
            }}
          >
            Remove key
          </button>
        </div>
      ) : null}
      {result ? (
        <div className="mt-3 space-y-2">
          <FormAlert error={result.error} success={result.success} />
          {result.tests?.map((test) => (
            <p key={test.level} className="text-sm">
              <span className="font-medium">{test.level}</span>{" "}
              <span className="text-zinc-500">({test.model})</span>:{" "}
              {test.problem ?? "works"}
            </p>
          ))}
        </div>
      ) : null}
    </section>
  );
}
