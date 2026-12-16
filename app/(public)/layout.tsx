import type { Metadata } from "next";

import { Footer } from "@/components/website/footer";
import { Navbar } from "@/components/website/navbar";
import { getPublicSite } from "@/lib/dal/settings";
import { siteTheme } from "@/lib/utils/site-theme";

export async function generateMetadata(): Promise<Metadata> {
  const { name, tagline } = await getPublicSite();
  return {
    title: {
      default: tagline ? `${name} — ${tagline}` : name,
      template: `%s — ${name}`,
    },
    description:
      tagline ?? `Admissions, contact details and information about ${name}.`,
  };
}

export default async function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const site = await getPublicSite();

  return (
    <div
      style={siteTheme(site.colors) as React.CSSProperties}
      className="site-theme flex min-h-screen flex-col bg-white font-sans text-zinc-900 dark:scheme-dark dark:bg-zinc-950 dark:text-zinc-100"
    >
      <Navbar name={site.name} logoUrl={site.logoUrl} />
      <main className="flex-1">{children}</main>
      <Footer site={site} />
    </div>
  );
}
