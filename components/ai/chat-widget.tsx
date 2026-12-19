"use client";

import { MessageCircle } from "lucide-react";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";

import type { ChatPanelProps } from "@/components/ai/chat-panel";

// Loaded on the first click, so pages stay light for people who never chat.
const ChatPanel = dynamic(
  () => import("@/components/ai/chat-panel").then((file) => file.ChatPanel),
  { ssr: false, loading: () => <p className="p-4 text-sm text-zinc-500">Opening…</p> }
);

/** A button in the corner that opens a chat. It covers the screen on phones. */
export function ChatWidget({
  button,
  buttonClassName,
  ...panel
}: ChatPanelProps & { button: string; buttonClassName: string }) {
  const [open, setOpen] = useState(false);
  const [used, setUsed] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    // On phones the page behind the chat must not scroll along.
    const phone = window.matchMedia("(max-width: 639px)").matches;
    const { overflow } = document.body.style;
    if (phone) document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = overflow;
    };
  }, [open]);

  function close() {
    setOpen(false);
    // The button is hidden while the chat is open, so wait until it is back.
    requestAnimationFrame(() => opener.current?.focus());
  }

  return (
    <div className="print:hidden">
      <button
        ref={opener}
        type="button"
        hidden={open}
        onClick={() => {
          setUsed(true);
          setOpen(true);
        }}
        className={`fixed right-4 bottom-4 z-40 items-center gap-2 rounded-full px-4 py-3 text-sm font-semibold shadow-lg sm:right-6 sm:bottom-6 ${open ? "" : "flex"} ${buttonClassName}`}
      >
        <MessageCircle className="h-5 w-5" aria-hidden="true" />
        {button}
      </button>
      {used ? (
        <section
          role="dialog"
          aria-label={panel.title}
          hidden={!open}
          onKeyDown={(event) => event.key === "Escape" && close()}
          className="fixed inset-0 z-50 bg-white sm:inset-auto sm:right-6 sm:bottom-6 sm:h-[min(44rem,calc(100dvh-3rem))] sm:w-[27rem] sm:overflow-hidden sm:rounded-2xl sm:border sm:border-zinc-200 sm:shadow-2xl dark:bg-zinc-950 sm:dark:border-zinc-800"
        >
          <ChatPanel {...panel} onClose={close} />
        </section>
      ) : null}
    </div>
  );
}
