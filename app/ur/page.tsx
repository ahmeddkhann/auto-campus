import { HomePage } from "@/components/website/home-page";
import { getPublicSite } from "@/lib/dal/settings";
import { siteIn } from "@/lib/website/content";

export default async function Page() {
  return <HomePage site={siteIn(await getPublicSite(), "ur")} lang="ur" />;
}
