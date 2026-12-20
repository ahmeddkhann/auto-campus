/** What the address of a list says about its order. */
export type SortParams = { sort?: string; dir?: string };

const words = new Intl.Collator("en", { numeric: true, sensitivity: "base" });

/**
 * Sorts a list by the column in the address. `columns` says what each column
 * compares. Empty values come last, and an unknown column changes nothing.
 */
export function sortRows<T>(
  rows: T[],
  { sort, dir }: SortParams,
  columns: Record<string, (row: T) => string | number | null | undefined>
): T[] {
  if (!sort || !Object.hasOwn(columns, sort)) return rows;
  const value = columns[sort];
  const turn = dir === "desc" ? -1 : 1;
  return [...rows].sort((one, two) => {
    const [a, b] = [value(one) ?? "", value(two) ?? ""];
    if (a === "" || b === "") return Number(a === "") - Number(b === "");
    return typeof a === "number" && typeof b === "number"
      ? (a - b) * turn
      : words.compare(String(a), String(b)) * turn;
  });
}
