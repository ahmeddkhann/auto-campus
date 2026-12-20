import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import Link from "next/link";

import type { SortParams } from "@/lib/utils/sort-rows";

/** A column title that sorts the list. Pressing it again turns the order around. */
export function SortHeader({
  column,
  label,
  params,
}: {
  column: string;
  label: string;
  /** The search parameters of the page. The filters stay as they are. */
  params: SortParams & Record<string, string | undefined>;
}) {
  const active = params.sort === column;
  const down = active && params.dir === "desc";
  const query = new URLSearchParams();
  for (const [name, value] of Object.entries(params)) {
    if (typeof value === "string" && value) query.set(name, value);
  }
  query.set("sort", column);
  query.set("dir", active && !down ? "desc" : "asc");
  const Icon = active ? (down ? ArrowDown : ArrowUp) : ArrowUpDown;

  return (
    <th
      className="px-3 py-2 font-medium"
      aria-sort={active ? (down ? "descending" : "ascending") : undefined}
    >
      <Link
        href={`?${query}`}
        scroll={false}
        prefetch={false}
        className={`inline-flex items-center gap-1 whitespace-nowrap hover:text-zinc-900 dark:hover:text-zinc-100 ${
          active ? "text-zinc-900 dark:text-zinc-100" : ""
        }`}
      >
        {label}
        <Icon
          className={`h-3.5 w-3.5 ${active ? "" : "opacity-40"}`}
          aria-hidden="true"
        />
      </Link>
    </th>
  );
}

/** Inside a search form, so that searching keeps the order. */
export function SortFields({ sort, dir }: SortParams) {
  return sort ? (
    <>
      <input type="hidden" name="sort" value={sort} />
      <input type="hidden" name="dir" value={dir === "desc" ? "desc" : "asc"} />
    </>
  ) : null;
}
