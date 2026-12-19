"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Laptop, Smartphone } from "lucide-react";

import { AboutPage } from "@/components/website/about-page";
import { HomePage } from "@/components/website/home-page";
import { SiteFrame } from "@/components/website/site-frame";
import { siteIn, type SiteContent } from "@/lib/website/content";
import type { Language } from "@/lib/website/words";

const DEVICES = [
  { key: "laptop", label: "Laptop", width: 1280, icon: Laptop },
  { key: "phone", label: "Phone", width: 390, icon: Smartphone },
] as const;

const PAGES = [
  { key: "home", label: "Home" },
  { key: "about", label: "About" },
] as const;

const BLANK_PAGE = "<!doctype html><html><head></head><body></body></html>";

/**
 * Draws the real public pages with unsaved content. They sit in an iframe so
 * the laptop and phone layouts follow the preview's width, not the window's.
 */
export function SitePreview({
  site,
  lang,
  part,
  onPick,
}: {
  site: SiteContent;
  lang: Language;
  /** The part that is open in the editor. The preview scrolls to it. */
  part: string;
  /** Called when someone clicks a part of the website in the preview. */
  onPick: (part: string) => void;
}) {
  const [device, setDevice] =
    useState<(typeof DEVICES)[number]["key"]>("laptop");
  const [page, setPage] = useState<(typeof PAGES)[number]["key"]>("home");
  const [lastPart, setLastPart] = useState(part);
  if (part !== lastPart) {
    setLastPart(part);
    if (part === "about") setPage("about");
    else if (part && part !== "contact") setPage("home");
  }
  // The click listener lives as long as the frame, so it reads the newest one.
  const pick = useRef(onPick);
  useEffect(() => {
    pick.current = onPick;
  });
  const [body, setBody] = useState<HTMLElement | null>(null);
  const [box, setBox] = useState({ width: 0, height: 0 });

  const measure = useCallback((element: HTMLDivElement | null) => {
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setBox({ width, height });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const connect = useCallback((frame: HTMLIFrameElement | null) => {
    if (!frame) return;
    const prepare = () => {
      const doc = frame.contentDocument;
      // Before srcDoc loads, the frame briefly holds a page it throws away.
      if (doc?.URL !== "about:srcdoc" || doc.readyState !== "complete") return;

      doc.documentElement.lang = document.documentElement.lang;
      doc.documentElement.className = document.documentElement.className;
      doc.body.className = document.body.className;
      doc.head.replaceChildren(
        ...Array.from(
          document.querySelectorAll('link[rel="stylesheet"], style'),
          (node) => doc.importNode(node, true)
        )
      );
      // Links would take the admin away from the editor. A click opens the
      // part that was clicked instead.
      doc.addEventListener(
        "click",
        (event) => {
          const target = event.target as Element | null;
          if (target?.closest?.("a")) {
            event.preventDefault();
            event.stopPropagation();
          }
          const id = target
            ?.closest?.("[data-part]")
            ?.getAttribute("data-part");
          if (id) pick.current(id);
        },
        true
      );
      const style = doc.createElement("style");
      style.textContent =
        "[data-part]{cursor:pointer}[data-part]:hover{outline:3px solid #2563eb;outline-offset:-3px}";
      doc.head.append(style);
      setBody(doc.body);
    };
    prepare();
    frame.addEventListener("load", prepare);
    return () => {
      frame.removeEventListener("load", prepare);
      setBody(null);
    };
  }, []);

  useEffect(() => {
    const element = body?.querySelector(`[data-part="${CSS.escape(part)}"]`);
    // Only the frame scrolls. scrollIntoView would move the editor as well.
    const top = element?.getBoundingClientRect().top ?? null;
    const view = body?.ownerDocument.defaultView;
    if (view && top !== null) view.scrollBy({ top: top - 80, behavior: "smooth" });
  }, [body, part, page]);

  const { width } = DEVICES.find(({ key }) => key === device)!;
  const scale = box.width ? Math.min(1, box.width / width) : 1;
  const shown = siteIn(
    { ...site, name: site.name.trim() || "School name" },
    lang
  );

  return (
    <div className="flex h-full flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Choice label="Page" options={PAGES} value={page} onChange={setPage} />
        <Choice
          label="Screen size"
          options={DEVICES}
          value={device}
          onChange={setDevice}
        />
      </div>
      <p className="text-sm text-zinc-500">
        This is how your website will look. Click any part of it to change it.
        Visitors see your changes after you press Save and publish.
      </p>
      <div
        ref={measure}
        className="relative min-h-0 flex-1 overflow-hidden rounded-xl border border-zinc-200 bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-950"
      >
        <iframe
          ref={connect}
          title="Website preview"
          srcDoc={BLANK_PAGE}
          className="absolute top-0 origin-top-left"
          style={{
            width,
            height: box.height / scale,
            left: (box.width - width * scale) / 2,
            transform: `scale(${scale})`,
          }}
        />
        {body
          ? createPortal(
              <SiteFrame site={shown} lang={lang}>
                {page === "home" ? (
                  <HomePage site={shown} lang={lang} />
                ) : (
                  <AboutPage site={shown} lang={lang} />
                )}
              </SiteFrame>,
              body
            )
          : null}
      </div>
    </div>
  );
}

/** A small row of buttons where exactly one is on. */
export function Choice<Key extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: ReadonlyArray<{
    key: Key;
    label: string;
    icon?: React.ComponentType<{ className?: string }>;
  }>;
  value: Key;
  onChange: (value: Key) => void;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="flex gap-1 rounded-lg bg-zinc-200/70 p-1 dark:bg-zinc-800"
    >
      {options.map(({ key, label: text, icon: Icon }) => (
        <button
          key={key}
          type="button"
          aria-pressed={value === key}
          onClick={() => onChange(key)}
          className={`flex flex-1 items-center justify-center gap-2 rounded-md px-3 py-1.5 text-sm font-medium transition ${
            value === key
              ? "bg-white text-zinc-900 shadow-sm dark:bg-zinc-950 dark:text-white"
              : "text-zinc-600 hover:text-zinc-900 dark:text-zinc-300 dark:hover:text-white"
          }`}
        >
          {Icon ? <Icon className="h-4 w-4" /> : null}
          {text}
        </button>
      ))}
    </div>
  );
}
