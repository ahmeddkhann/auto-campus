import Link from "next/link";
import { ArrowRight, ClipboardList, ShieldCheck } from "lucide-react";

import { HomeSectionBlock } from "@/components/website/home-section";
import type { SiteContent } from "@/lib/website/content";
import { SITE_TEXT, pathIn, type Language } from "@/lib/website/words";

/** Decorative product preview for the hero (not real data). */
function DashboardPreview({ lang }: { lang: Language }) {
  const t = SITE_TEXT[lang].preview;
  const rows = t.names.map((name, index) => ({ name, away: index === 2 }));

  return (
    <div aria-hidden="true" className="relative mx-auto w-full max-w-md sm:mb-8 lg:max-w-none">
      <div className="absolute -inset-6 -z-10 rounded-[2rem] bg-gradient-to-tr from-brand-primary/25 via-brand-secondary/20 to-transparent blur-2xl" />

      <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-xl shadow-zinc-900/10 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-zinc-500">{t.class}</p>
            <p className="font-semibold text-zinc-900 dark:text-white">
              {t.title}
            </p>
          </div>
          <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">
            {t.saved}
          </span>
        </div>

        <ul className="mt-4 divide-y divide-zinc-100 dark:divide-zinc-800">
          {rows.map((row) => (
            <li key={row.name} className="flex items-center justify-between py-2.5">
              <span className="flex items-center gap-3">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-zinc-100 text-xs font-semibold text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                  {Array.from(row.name)[0]}
                </span>
                <span className="text-sm text-zinc-700 dark:text-zinc-200">
                  {row.name}
                </span>
              </span>
              <span
                className={`text-xs font-medium ${
                  row.away
                    ? "text-amber-600 dark:text-amber-400"
                    : "text-emerald-600 dark:text-emerald-400"
                }`}
              >
                {row.away ? t.leave : t.present}
              </span>
            </li>
          ))}
        </ul>
      </div>

      <div className="absolute -bottom-14 -start-4 hidden w-52 rounded-2xl border border-zinc-200 bg-white p-4 shadow-lg shadow-zinc-900/10 sm:block lg:-start-10 dark:border-zinc-800 dark:bg-zinc-900">
        <p className="text-xs font-medium text-zinc-500">{t.fees}</p>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
          <div className="h-full w-3/4 rounded-full bg-linear-to-r/srgb from-brand-text to-brand-text-2" />
        </div>
        <p className="mt-2 text-xs text-zinc-500">{t.month}</p>
      </div>

      <div className="absolute -end-3 -top-5 hidden items-center gap-2 rounded-full border border-zinc-200 bg-white px-3 py-2 text-xs font-medium text-zinc-700 shadow-lg shadow-zinc-900/10 sm:flex lg:-end-6 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200">
        <ClipboardList className="h-4 w-4 text-brand-text" />
        {t.admission}
      </div>
    </div>
  );
}

/**
 * The public home page. Also drawn by the editor preview, so no server code.
 * `site` comes from `siteIn`, so it is in the right language already.
 */
export function HomePage({ site, lang }: { site: SiteContent; lang: Language }) {
  const { name, tagline, heroText, heroButton, heroSecondButton, heroImageUrl } =
    site;

  return (
    <>
      {/* Hero */}
      <section
        data-part="hero"
        className="relative isolate overflow-hidden"
      >
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top,color-mix(in_srgb,var(--brand-primary)_12%,transparent),transparent_60%)] dark:bg-[radial-gradient(ellipse_at_top,color-mix(in_srgb,var(--brand-secondary)_18%,transparent),transparent_60%)]"
        />
        <div className="mx-auto grid max-w-6xl items-center gap-14 px-5 pb-20 pt-14 sm:px-8 sm:pt-20 lg:grid-cols-[1.1fr_1fr] lg:gap-16 lg:pb-28 lg:pt-24">
          <div className="min-w-0 text-center lg:text-start">
            {tagline ? (
              <p className="mb-6 inline-flex items-center gap-2 rounded-2xl border border-brand-primary/25 bg-brand-primary/10 px-3 py-1 text-xs font-medium text-brand-text">
                <ShieldCheck
                  className="h-3.5 w-3.5 shrink-0 text-brand-accent"
                  aria-hidden="true"
                />
                {tagline}
              </p>
            ) : null}

            <h1
              className={`break-words font-bold tracking-tight ${
                name.length > 14
                  ? "text-4xl sm:text-5xl"
                  : "text-5xl sm:text-6xl lg:text-7xl"
              }`}
            >
              <span className="bg-linear-to-r/srgb from-brand-text to-brand-text-2 bg-clip-text text-transparent">
                {name}
              </span>
            </h1>

            <p className="mx-auto mt-6 max-w-xl whitespace-pre-line break-words text-lg leading-relaxed text-zinc-600 lg:mx-0 dark:text-zinc-300">
              {heroText}
            </p>

            <div className="mt-9 flex flex-col gap-3 sm:flex-row sm:justify-center lg:justify-start">
              <Link
                href={pathIn(lang, "/admission")}
                className="group inline-flex items-center justify-center gap-2 rounded-full bg-linear-to-r/srgb from-brand-from to-brand-to px-7 py-3.5 font-medium text-brand-on shadow-lg shadow-brand-primary/25 ring-1 ring-inset ring-black/10 dark:ring-white/15 transition hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-text"
              >
                {heroButton}
                <ArrowRight
                  className="h-4 w-4 transition-transform group-hover:translate-x-0.5 rtl:rotate-180"
                  aria-hidden="true"
                />
              </Link>
              <Link
                href="/login"
                className="inline-flex items-center justify-center rounded-full border border-zinc-300 bg-white px-7 py-3.5 font-medium text-zinc-800 transition hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800"
              >
                {heroSecondButton}
              </Link>
            </div>
          </div>

          {heroImageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- uploaded to Supabase storage
            <img
              src={heroImageUrl}
              alt=""
              className="mx-auto aspect-4/3 w-full max-w-xl rounded-2xl object-cover shadow-xl shadow-zinc-900/10 lg:max-w-none"
            />
          ) : (
            <DashboardPreview lang={lang} />
          )}
        </div>
      </section>

      {site.sections.map((section) => (
        <HomeSectionBlock key={section.id} section={section} lang={lang} />
      ))}
    </>
  );
}
