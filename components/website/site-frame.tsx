import { Footer } from "@/components/website/footer";
import { Navbar } from "@/components/website/navbar";
import { siteTheme } from "@/lib/utils/site-theme";
import type { SiteContent } from "@/lib/website/content";

/** Brand colours, navbar and footer around a public page or its preview. */
export function SiteFrame({
  site,
  children,
}: {
  site: SiteContent;
  children: React.ReactNode;
}) {
  return (
    <div
      style={siteTheme(site.colors) as React.CSSProperties}
      className="site-theme flex min-h-screen flex-col bg-white font-sans text-zinc-900 dark:scheme-dark dark:bg-zinc-950 dark:text-zinc-100"
    >
      <Navbar
        name={site.name}
        logoUrl={site.logoUrl}
        showFeatures={site.show.features}
      />
      <main className="flex-1">{children}</main>
      <Footer site={site} />
    </div>
  );
}
