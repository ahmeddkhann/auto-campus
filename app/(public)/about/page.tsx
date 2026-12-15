import type { Metadata } from "next";

import { getPublicSite } from "@/lib/dal/settings";

export const metadata: Metadata = { title: "About" };

export default async function AboutPage() {
  const { name, aboutText } = await getPublicSite();

  return (
    <div className="mx-auto max-w-3xl px-5 py-16 sm:px-8">
      <h1 className="break-words text-3xl font-bold tracking-tight sm:text-4xl">
        About {name}
      </h1>
      <p className="mt-6 whitespace-pre-line break-words leading-relaxed text-zinc-600 dark:text-zinc-300">
        {aboutText ??
          `${name} manages admissions, classes, attendance, exams and fees in one place. Apply for admission online, and the school office will review your application.`}
      </p>
    </div>
  );
}
