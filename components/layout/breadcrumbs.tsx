import Link from "next/link";

import { crumbsFor } from "@/components/layout/page-titles";

/** Where you are, with a link to every page above this one. */
export function Breadcrumbs({ pathname }: { pathname: string }) {
  const crumbs = crumbsFor(pathname);
  if (crumbs.length < 2) return null;
  return (
    <nav aria-label="Where you are" className="mb-4 print:hidden">
      <ol className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-zinc-500">
        {crumbs.map(({ href, title }, n) => (
          <li key={href} className="flex items-center gap-2">
            {n > 0 ? <span aria-hidden="true">/</span> : null}
            {n === crumbs.length - 1 ? (
              <span aria-current="page" className="text-zinc-900 dark:text-zinc-100">
                {title}
              </span>
            ) : (
              <Link href={href} className="hover:underline">
                {title}
              </Link>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
