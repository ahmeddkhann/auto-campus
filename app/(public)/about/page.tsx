import type { Metadata } from "next";

import { AboutPage } from "@/components/website/about-page";
import { getPublicSite } from "@/lib/dal/settings";

export const metadata: Metadata = { title: "About" };

export default async function Page() {
  return <AboutPage site={await getPublicSite()} />;
}
