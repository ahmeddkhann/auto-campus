import { WebsiteEditor } from "@/components/website/editor/website-editor";
import { getSiteSettings } from "@/lib/dal/settings";
import { siteContentFromRow } from "@/lib/website/content";

export const instant = false;

export default async function AdminWebsitePage() {
  return <WebsiteEditor initial={siteContentFromRow(await getSiteSettings())} />;
}
