import type { Metadata } from "next";

import { ParentChat } from "@/components/ai/parent-chat";
import { SiteFrame } from "@/components/website/site-frame";
import { isParentChatOn } from "@/lib/dal/ai";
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
  const [site, hasChat] = await Promise.all([
    getPublicSite(),
    // Without the AI settings there is no chat, but the website still works.
    isParentChatOn().catch(() => false),
  ]);

  return (
    <SiteFrame site={site}>
      {children}
      {hasChat ? <ParentChat school={site.name} /> : null}
    </SiteFrame>
  );
}
