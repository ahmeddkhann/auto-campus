import type { Metadata } from "next";

import { ParentChat } from "@/components/ai/parent-chat";
import { SiteFrame } from "@/components/website/site-frame";
import { isParentChatOn } from "@/lib/dal/ai";
import { getPublicSite } from "@/lib/dal/settings";
import { siteIn } from "@/lib/website/content";
import type { Language } from "@/lib/website/words";

export async function siteMetadata(lang: Language): Promise<Metadata> {
  const { name, tagline, heroText } = siteIn(await getPublicSite(), lang);
  return {
    title: {
      default: tagline ? `${name} — ${tagline}` : name,
      template: `%s — ${name}`,
    },
    description: tagline || heroText,
  };
}

/** Navbar, footer and chat around every public page, in one language. */
export async function PublicLayout({
  lang,
  children,
}: {
  lang: Language;
  children: React.ReactNode;
}) {
  const [saved, hasChat] = await Promise.all([
    getPublicSite(),
    // Without the AI settings there is no chat, but the website still works.
    isParentChatOn().catch(() => false),
  ]);
  const site = siteIn(saved, lang);

  return (
    <SiteFrame site={site} lang={lang}>
      {children}
      {hasChat ? <ParentChat school={site.name} lang={lang} /> : null}
    </SiteFrame>
  );
}
