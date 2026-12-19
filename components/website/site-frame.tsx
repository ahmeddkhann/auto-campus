import { Footer } from "@/components/website/footer";
import { Navbar } from "@/components/website/navbar";
import { siteTheme } from "@/lib/utils/site-theme";
import type { SiteContent } from "@/lib/website/content";
import { dirOf, type Language } from "@/lib/website/words";

/** Brand colours, navbar and footer around a public page or its preview. */
export function SiteFrame({
  site,
  lang,
  children,
}: {
  site: SiteContent;
  lang: Language;
  children: React.ReactNode;
}) {
  const features = site.sections.find(({ id }) => id === "features");
  return (
    <div
      style={siteTheme(site.colors) as React.CSSProperties}
      lang={lang}
      dir={dirOf(lang)}
      className={`site-theme ${lang === "ur" ? "urdu" : "font-sans"} flex min-h-screen flex-col bg-white text-zinc-900 dark:scheme-dark dark:bg-zinc-950 dark:text-zinc-100`}
    >
      <Navbar
        name={site.name}
        logoUrl={site.logoUrl}
        featuresLabel={
          features ? features.label || features.title : ""
        }
        lang={lang}
      />
      <main className="flex-1">{children}</main>
      <Footer site={site} lang={lang} />
    </div>
  );
}
