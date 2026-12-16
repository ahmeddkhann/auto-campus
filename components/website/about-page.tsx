import { defaultAboutText, type SiteContent } from "@/lib/website/content";

/** The public About page. Also drawn by the editor preview. */
export function AboutPage({ site }: { site: SiteContent }) {
  return (
    <div className="mx-auto max-w-3xl px-5 py-16 sm:px-8">
      <h1 className="break-words text-3xl font-bold tracking-tight sm:text-4xl">
        About {site.name}
      </h1>
      <p className="mt-6 whitespace-pre-line break-words leading-relaxed text-zinc-600 dark:text-zinc-300">
        {site.aboutText || defaultAboutText(site.name)}
      </p>
    </div>
  );
}
