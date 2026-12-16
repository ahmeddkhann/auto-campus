import { HomePage } from "@/components/website/home-page";
import { getPublicSite } from "@/lib/dal/settings";

export default async function LandingPage() {
  return <HomePage site={await getPublicSite()} />;
}
