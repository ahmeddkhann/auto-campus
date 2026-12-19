"use client";

import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import { RotateCcw, SendHorizontal, Square, X } from "lucide-react";
import { useEffect, useRef, useState, type ComponentType } from "react";

import { ActionCard } from "@/components/ai/action-card";
import { FormAlert } from "@/components/ui/form-alert";
import { MAX_QUESTION, namesIn, type ChatMessage } from "@/lib/ai/chat-message";
import { unmask, type MaskNames } from "@/lib/ai/mask";
import type { ActionState } from "@/lib/utils/action-state";
import { SITE_TEXT, sayIn, type Language } from "@/lib/website/words";

const iconButton =
  "rounded-lg p-2 text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800";

export type ChatPanelProps = {
  api: string;
  title: string;
  intro: string;
  /** Example questions. A click puts one in the box, ready to change. */
  examples: string[];
  /** Colours of the buttons and of the person's own messages. */
  accentClassName: string;
  /** The language of the buttons. Answers follow the question. */
  lang?: Language;
  /** Something to show above the chat. `onLeave` clears it. */
  Bar?: ComponentType<{ onLeave: () => void }>;
};

export function ChatPanel({
  api,
  title,
  intro,
  examples,
  accentClassName,
  lang = "en",
  Bar,
  onClose,
}: ChatPanelProps & { onClose: () => void }) {
  const t = SITE_TEXT[lang].chat;
  const { messages, setMessages, sendMessage, status, error, stop, clearError } =
    useChat<ChatMessage>({
      transport: new DefaultChatTransport({ api }),
      throttle: 50,
    });
  const [question, setQuestion] = useState("");
  const box = useRef<HTMLTextAreaElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const following = useRef(true);
  const busy = status === "submitted" || status === "streaming";
  const names = namesIn(messages);

  useEffect(() => {
    box.current?.focus();
  }, []);
  // Follows the answer, unless the person scrolled up to read something.
  useEffect(() => {
    if (list.current && following.current) {
      list.current.scrollTop = list.current.scrollHeight;
    }
  }, [messages, status, error]);

  function send() {
    const text = question.trim();
    if (!text || busy) return;
    setQuestion("");
    following.current = true;
    void sendMessage({ text });
  }

  function clear() {
    void stop();
    clearError();
    setMessages([]);
  }

  /** Kept in the message, so the card still shows it after closing the chat. */
  function saveOutcome(id: string, outcome: NonNullable<ActionState>) {
    setMessages((all) =>
      all.map((message) => ({
        ...message,
        parts: message.parts.map((part) =>
          part.type === "data-action" && part.data.id === id
            ? {
                ...part,
                data: {
                  ...part.data,
                  status: outcome.success ? ("done" as const) : ("failed" as const),
                  message: outcome.success ?? outcome.error,
                },
              }
            : part
        ),
      }))
    );
  }

  return (
    <div className="flex h-full flex-col">
      <header className="flex items-center gap-1 border-b border-zinc-200 py-2 pe-2 ps-4 dark:border-zinc-800">
        <h2 className="me-auto font-semibold">{title}</h2>
        {messages.length > 0 ? (
          <button
            type="button"
            className={iconButton}
            aria-label={t.restart}
            title={t.restart}
            onClick={() => {
              clear();
              box.current?.focus();
            }}
          >
            <RotateCcw className="h-4 w-4" />
          </button>
        ) : null}
        <button type="button" className={iconButton} aria-label={t.close} onClick={onClose}>
          <X className="h-5 w-5" />
        </button>
      </header>
      {Bar ? <Bar onLeave={clear} /> : null}

      <div
        ref={list}
        onScroll={({ currentTarget: { scrollHeight, scrollTop, clientHeight } }) => {
          following.current = scrollHeight - scrollTop - clientHeight < 80;
        }}
        aria-live="polite"
        aria-busy={busy}
        className="flex-1 space-y-4 overflow-y-auto overscroll-contain p-4 text-sm"
      >
        {messages.length === 0 ? (
          <div className="space-y-3">
            <p className="text-zinc-600 dark:text-zinc-300">{intro}</p>
            {examples.map((example) => (
              <button
                key={example}
                type="button"
                onClick={() => {
                  setQuestion(example);
                  box.current?.focus();
                }}
                className="block w-full rounded-lg border border-zinc-200 px-3 py-2 text-start hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-900"
              >
                {example}
              </button>
            ))}
          </div>
        ) : null}

        {messages.map((message, index) => (
          <Message
            key={message.id}
            message={message}
            names={names}
            finished={!busy || index < messages.length - 1}
            noAnswer={t.noAnswer}
            accentClassName={accentClassName}
            onOutcome={saveOutcome}
          />
        ))}
        {busy ? <p className="animate-pulse text-zinc-500">{t.working}</p> : null}
        {error ? (
          <FormAlert
            error={sayIn(
              lang,
              error instanceof TypeError
                ? "There is no connection. Please try again."
                : // A server that is down answers with a page or code, not a sentence.
                  /^[A-Z][^<>{}]{5,300}$/.test(error.message)
                  ? error.message
                  : "Something went wrong. Please try again in a moment."
            )}
          />
        ) : null}
      </div>

      <form
        className="border-t border-zinc-200 p-3 dark:border-zinc-800"
        onSubmit={(event) => {
          event.preventDefault();
          send();
        }}
      >
        <div className="flex items-end gap-2">
          <textarea
            ref={box}
            rows={2}
            value={question}
            maxLength={MAX_QUESTION}
            aria-label={t.write}
            placeholder={t.write}
            onChange={(event) => setQuestion(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault();
                send();
              }
            }}
            // 16px on phones, or the browser zooms in.
            className="max-h-40 w-full resize-none rounded-lg border border-zinc-300 bg-transparent px-3 py-2 text-base outline-none focus:border-focus focus:ring-2 focus:ring-focus/20 sm:text-sm dark:border-zinc-700"
          />
          {busy ? (
            <button type="button" aria-label={t.stop} className={`${sendButton} ${accentClassName}`} onClick={() => void stop()}>
              <Square className="h-4 w-4" />
            </button>
          ) : (
            <button type="submit" aria-label={t.send} disabled={!question.trim()} className={`${sendButton} ${accentClassName}`}>
              <SendHorizontal className="h-4 w-4" />
            </button>
          )}
        </div>
        <p className="mt-2 text-xs text-zinc-500">
          {t.careful}
        </p>
      </form>
    </div>
  );
}

const sendButton =
  "rounded-lg p-3 disabled:cursor-not-allowed disabled:opacity-60";

function Message({
  message: { role, parts },
  names,
  finished,
  noAnswer,
  accentClassName,
  onOutcome,
}: {
  message: ChatMessage;
  names: MaskNames;
  finished: boolean;
  noAnswer: string;
  accentClassName: string;
  onOutcome: (id: string, outcome: NonNullable<ActionState>) => void;
}) {
  const shown = parts.filter(
    (part) => part.type === "data-action" || (part.type === "text" && part.text.trim())
  );
  if (shown.length === 0) {
    return finished ? (
      <p className="text-zinc-500">{noAnswer}</p>
    ) : null;
  }
  // The preview belongs below the text that announces it.
  const texts = shown.filter((part) => part.type === "text");
  const actions = shown.filter((part) => part.type === "data-action");
  return (
    <div className="space-y-3">
      {texts.map((part, index) => (
        <p
          key={index}
          dir="auto"
          className={`w-fit break-words whitespace-pre-wrap ${
            role === "user"
              ? `ms-auto max-w-[85%] rounded-2xl rounded-ee-sm px-3 py-2 ${accentClassName}`
              : "max-w-full"
          }`}
        >
          {role === "user" ? part.text : unmask(part.text.trim(), names)}
        </p>
      ))}
      {finished
        ? actions.map(({ data }) => (
            <ActionCard
              key={data.id}
              action={data}
              onDone={(outcome) => onOutcome(data.id, outcome)}
            />
          ))
        : null}
    </div>
  );
}
