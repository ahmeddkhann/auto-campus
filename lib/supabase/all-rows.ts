import "server-only";

const PAGE_SIZE = 1000;

type Page<T> = PromiseLike<{ data: T[] | null; error: Error | null }>;

/**
 * Reads every row of a query. Supabase returns at most 1,000 rows at a time, so
 * a total made from one request would be wrong once there are more. The query
 * must have a fixed order.
 */
export async function allRows<T>(query: (from: number, to: number) => Page<T>) {
  const rows: T[] = [];
  for (;;) {
    const { data, error } = await query(rows.length, rows.length + PAGE_SIZE - 1);
    if (error) throw error;
    rows.push(...(data ?? []));
    if (!data || data.length < PAGE_SIZE) return rows;
  }
}
