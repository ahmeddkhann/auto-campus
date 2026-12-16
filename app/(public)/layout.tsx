import type { Metadata } from "next";

import { SiteFrame } from "@/components/website/site-frame";
import { getPublicSite } from "@/lib/dal/settings";

export async function generateMetadata(): Promise<Metadata> {
  const { name, tagline } = await getPublicSite();
  return {
    title: {
      default: tagline ? `${name} — ${tagline}` : name,
      template: `%s — ${name}`,
    },
    description:
      tagline || `Admissions, contact details and information about ${name}.`,
  };
}

export default async function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <SiteFrame site={await getPublicSite()}>{children}</SiteFrame>;
}
