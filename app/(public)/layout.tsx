import { PublicLayout, siteMetadata } from "@/components/website/public-layout";

export const generateMetadata = () => siteMetadata("en");

export default function Layout({ children }: { children: React.ReactNode }) {
  return <PublicLayout lang="en">{children}</PublicLayout>;
}
