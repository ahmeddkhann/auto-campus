import { PublicLayout, siteMetadata } from "@/components/website/public-layout";

export const generateMetadata = () => siteMetadata("ur");

export default function Layout({ children }: { children: React.ReactNode }) {
  return <PublicLayout lang="ur">{children}</PublicLayout>;
}
