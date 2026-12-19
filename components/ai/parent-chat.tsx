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

const ACCENT =
  "bg-linear-to-r/srgb from-brand-from to-brand-to text-brand-on ring-1 ring-inset ring-black/10 hover:opacity-95 dark:ring-white/15";
const textButton = "font-medium text-brand-text hover:underline";

const EXAMPLES = [
  "How do I apply for admission?",
  "How can I contact the school?",
  "How did my child do in the last tests?",
];

/** The chat on the public website. */
export function ParentChat({ school }: { school: string }) {
  return (
    <ChatWidget
      button="Ask us"
      accentClassName={ACCENT}
      api="/api/parent-chat"
      title={`Ask ${school}`}
      intro="Ask anything about the school. For your own child's results and attendance, show first that you are the guardian."
      examples={EXAMPLES}
      Bar={ChildBar}
    />
  );
}

/** Shows whose records the chat can see, and lets a guardian prove who they are. */
function ChildBar({ onLeave }: { onLeave: () => void }) {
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
        if ("error" in result) return setError(result.error);
        setCheckId(result.id);
        show("code");
      } else {
        const result = await enterParentCode(checkId, value).catch(() => failed);
        if ("error" in result) return setError(result.error);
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
          You can ask about <strong>{child}</strong>.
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
          Sign out
        </button>
      </div>
    );
  }
  if (step === "closed") {
    return (
      <div className={box}>
        <button type="button" className={textButton} onClick={() => show("roll")}>
          Ask about my child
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
          ? "If the roll number is right and the school has confirmed the guardian's email, a code is on its way. It works for 10 minutes."
          : "We send a code to the guardian's email that the school has on file."}
      </p>
      <FormAlert error={error} />
      <div>
        <label htmlFor={field} className={labelClassName}>
          {isCode ? "Code from the email" : "Your child's roll number"}
        </label>
        <input
          key={step}
          id={field}
          autoFocus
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
          {busy ? "Please wait…" : isCode ? "Check code" : "Send code"}
        </button>
        {isCode ? (
          <button type="button" className={textButton} onClick={() => show("roll")}>
            Ask for a new code
          </button>
        ) : null}
        <button type="button" className={textButton} onClick={() => show("closed")}>
          Cancel
        </button>
      </div>
    </form>
  );
}
