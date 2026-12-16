import Link from "next/link";

import { buttonSecondaryClassName } from "@/components/ui/field";

/** Centred message for "not found" and error screens. */
export function MessagePage({
  title,
  text,
  homeHref = "/",
  homeLabel = "Go to the home page",
  children,
}: {
  title: string;
  text: string;
  homeHref?: string;
  homeLabel?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center px-5 py-24 text-center font-sans">
      <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{title}</h1>
      <p className="mt-3 max-w-md text-zinc-600 dark:text-zinc-400">{text}</p>
      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        {children}
        <Link href={homeHref} className={buttonSecondaryClassName}>
          {homeLabel}
        </Link>
      </div>
    </div>
  );
}
