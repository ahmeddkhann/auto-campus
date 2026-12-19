import "server-only";

import { getSiteSettings } from "@/lib/dal/settings";
import { siteContentFromRow } from "@/lib/website/content";

/** The name and logo at the top of every printed page. */
export async function getSchool() {
  const { name, logoUrl } = siteContentFromRow(await getSiteSettings());
  return { name, logoUrl };
}
