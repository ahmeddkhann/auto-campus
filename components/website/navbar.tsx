"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Languages, Menu, X } from "lucide-react";

import { SiteLogo } from "@/components/website/site-logo";
import {
  SITE_TEXT,
  otherLanguagePath,
  pathIn,
  type Language,
} from "@/lib/website/words";

export function Navbar({
  name,
  logoUrl,
  featuresLabel,
  lang,
}: {
  name: string;
  logoUrl: string;
  /** The name of the features section, or empty when it is hidden. */
  featuresLabel: string;
  lang: Language;
}) {
  const t = SITE_TEXT[lang];
  const pathname = usePathname();
  const navItems = [
    ...(featuresLabel
      ? [{ label: featuresLabel, href: `${pathIn(lang, "/")}#features` }]
      : []),
    { label: t.admission, href: pathIn(lang, "/admission") },
    { label: t.about, href: pathIn(lang, "/about") },
  ];
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  return (
    <nav className="sticky top-0 z-50 border-b border-zinc-200/70 bg-white/80 backdrop-blur-md dark:border-zinc-800/70 dark:bg-zinc-950/80">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-3.5 sm:px-8">
        <Link
          href={pathIn(lang, "/")}
          className="flex min-w-0 items-center gap-2.5"
          onClick={() => setIsMenuOpen(false)}
        >
          <SiteLogo logoUrl={logoUrl} />
          <span className="truncate text-lg font-semibold tracking-tight text-zinc-900 dark:text-white">
            {name}
          </span>
        </Link>

        <div className="ms-auto hidden shrink-0 items-center gap-8 md:flex">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="text-sm font-medium text-zinc-600 transition-colors hover:text-zinc-900 dark:text-zinc-300 dark:hover:text-white"
            >
              {item.label}
            </Link>
          ))}

          <Link
            href="/login"
            className="rounded-full bg-zinc-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-zinc-700 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
          >
            {t.signIn}
          </Link>
        </div>

        <Link
          href={otherLanguagePath(lang, pathname)}
          lang={lang === "en" ? "ur" : "en"}
          className={`${
            lang === "en" ? "urdu" : "font-sans"
          } ms-auto flex shrink-0 items-center gap-2 rounded-full border border-zinc-300 px-3 py-1 text-sm font-medium text-zinc-700 transition hover:bg-zinc-100 md:ms-0 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800`}
        >
          <Languages className="h-4 w-4" aria-hidden="true" />
          {lang === "en" ? "اردو" : "English"}
        </Link>

        <button
          type="button"
          onClick={() => setIsMenuOpen((open) => !open)}
          aria-label={isMenuOpen ? t.closeMenu : t.openMenu}
          aria-expanded={isMenuOpen}
          aria-controls="mobile-menu"
          className="rounded-lg p-2 text-zinc-700 hover:bg-zinc-100 md:hidden dark:text-zinc-200 dark:hover:bg-zinc-800"
        >
          {isMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </div>

      {isMenuOpen && (
        <div
          id="mobile-menu"
          className="border-t border-zinc-200 px-5 pb-5 pt-2 md:hidden dark:border-zinc-800"
        >
          <div className="flex flex-col">
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setIsMenuOpen(false)}
                className="rounded-lg px-2 py-3 font-medium text-zinc-700 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                {item.label}
              </Link>
            ))}
            <Link
              href="/login"
              onClick={() => setIsMenuOpen(false)}
              className="mt-3 rounded-full bg-zinc-900 px-4 py-3 text-center text-sm font-medium text-white dark:bg-white dark:text-zinc-900"
            >
              {t.signIn}
            </Link>
          </div>
        </div>
      )}
    </nav>
  );
}
