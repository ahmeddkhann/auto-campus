import type { Metadata } from "next";

import { AboutPage } from "@/components/website/about-page";
import { getPublicSite } from "@/lib/dal/settings";
import { siteIn } from "@/lib/website/content";
import { SITE_TEXT } from "@/lib/website/words";

export const metadata: Metadata = { title: SITE_TEXT.ur.about };

export default async function Page() {
  return <AboutPage site={siteIn(await getPublicSite(), "ur")} lang="ur" />;
}
