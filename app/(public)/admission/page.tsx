import type { Metadata } from "next";

import { AdmissionPage } from "@/components/website/admission-page";
import { SITE_TEXT } from "@/lib/website/words";

export const metadata: Metadata = { title: SITE_TEXT.en.admission };

export const instant = false;

export default function Page() {
  return <AdmissionPage lang="en" />;
}
