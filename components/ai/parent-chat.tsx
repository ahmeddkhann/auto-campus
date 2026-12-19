"use client";

import { useEffect, useId, useState, useTransition } from "react";

import {
  askParentCode,
  enterParentCode,
  getMyChild,
  leaveParentChat,
} from "@/actions/parent-chat";
import { ChatWidget } from "@/components/ai/chat-widget";
import { fieldClassName, labelClassName } from "@/components/ui/field";
import { FormAlert } from "@/components/ui/form-alert";
import { SITE_TEXT, sayIn, type Language } from "@/lib/website/words";

const ACCENT =
  "bg-linear-to-r/srgb from-brand-from to-brand-to text-brand-on ring-1 ring-inset ring-black/10 hover:opacity-95 dark:ring-white/15";
const textButton = "font-medium text-brand-text hover:underline";

/** The chat on the public website. */
export function ParentChat({ school, lang }: { school: string; lang: Language }) {
  const t = SITE_TEXT[lang].chat;
  return (
    <ChatWidget
      button={t.button}
      accentClassName={ACCENT}
      api="/api/parent-chat"
      title={t.title(school)}
      intro={t.intro}
      examples={t.examples}
      lang={lang}
      Bar={CHILD_BAR[lang]}
    />
  );
}

type BarProps = { onLeave: () => void };
// Fixed components, so that the chat does not start again on every render.
const CHILD_BAR: Record<Language, (props: BarProps) => React.ReactNode> = {
  en: (props) => <ChildBar {...props} lang="en" />,
  ur: (props) => <ChildBar {...props} lang="ur" />,
};

/** Shows whose records the chat can see, and lets a guardian prove who they are. */
function ChildBar({ onLeave, lang }: BarProps & { lang: Language }) {
  const t = SITE_TEXT[lang].chat;
  const [child, setChild] = useState<string | null>(null);
  const [step, setStep] = useState<"closed" | "roll" | "code">("closed");
  const [checkId, setCheckId] = useState("");
  const [value, setValue] = useState("");
  const [error, setError] = useState("");
  const [busy, startTransition] = useTransition();
  const field = useId();

  useEffect(() => {
    let current = true;
    getMyChild().then(
      (name) => current && setChild(name),
      () => {} // Asking again for a code still works.
    );
    return () => {
      current = false;
    };
  }, []);

  function show(next: typeof step) {
    setStep(next);
    setValue("");
    setError("");
  }

  function submit() {
    startTransition(async () => {
      setError("");
      const failed = { error: "There is no connection. Please try again." };
      if (step === "roll") {
        const result = await askParentCode(value).catch(() => failed);
        if ("error" in result) return setError(sayIn(lang, result.error));
        setCheckId(result.id);
        show("code");
      } else {
        const result = await enterParentCode(checkId, value).catch(() => failed);
        if ("error" in result) return setError(sayIn(lang, result.error));
        setChild(result.child);
        show("closed");
      }
    });
  }

  const box = "border-b border-zinc-200 px-4 py-3 text-sm dark:border-zinc-800";
  if (child) {
    return (
      <div className={`${box} flex items-center justify-between gap-3`}>
        <p className="min-w-0 break-words">
          {t.askAbout} <strong>{child}</strong>
        </p>
        <button
          type="button"
          className={`${textButton} shrink-0`}
          onClick={() => {
            setChild(null);
            onLeave();
            void leaveParentChat().catch(() => {});
          }}
        >
          {t.leave}
        </button>
      </div>
    );
  }
  if (step === "closed") {
    return (
      <div className={box}>
        <button type="button" className={textButton} onClick={() => show("roll")}>
          {t.askChild}
        </button>
      </div>
    );
  }

  const isCode = step === "code";
  return (
    <form
      className={`${box} space-y-3`}
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <p className="text-zinc-600 dark:text-zinc-300">
        {isCode
          ? t.codeSent
          : t.codeInfo}
      </p>
      <FormAlert error={error} />
      <div>
        <label htmlFor={field} className={labelClassName}>
          {isCode ? t.code : t.roll}
        </label>
        <input
          key={step}
          id={field}
          autoFocus
          dir="ltr"
          required
          maxLength={50}
          inputMode={isCode ? "numeric" : "text"}
          autoComplete={isCode ? "one-time-code" : "off"}
          value={value}
          onChange={(event) => setValue(event.target.value)}
          className={`${fieldClassName} text-base sm:text-sm`}
        />
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <button
          type="submit"
          disabled={busy}
          className={`rounded-lg px-4 py-2 font-semibold disabled:opacity-60 ${ACCENT}`}
        >
          {busy ? t.wait : isCode ? t.checkCode : t.sendCode}
        </button>
        {isCode ? (
          <button type="button" className={textButton} onClick={() => show("roll")}>
            {t.newCode}
          </button>
        ) : null}
        <button type="button" className={textButton} onClick={() => show("closed")}>
          {t.cancel}
        </button>
      </div>
    </form>
  );
}
