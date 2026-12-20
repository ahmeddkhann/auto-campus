/**
 * A small in-memory Supabase. It answers the requests the real client sends, so
 * tests run the real code without touching a real project.
 *
 * Rows are returned whole, so a seeded row carries its joined data itself, for
 * example `{ id, sections: { class_id } }`.
 */
type Row = Record<string, unknown>;
type Failure = { message: string; code?: string };

export type FakeRequest = { method: string; path: string; body?: unknown };

/** Times compare as times, whatever their format. Other text compares as text. */
function comparable(value: string) {
  return /^\d{4}-\d\d-\d\dT/.test(value) ? new Date(value).toISOString() : value;
}

const URL_BASE = "http://supabase.test";

export function uuid(n: number) {
  return `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
}

export function fakeSupabase(
  seed: Record<string, Row[]> = {},
  options: {
    /** Columns that must be unique together, per table. */
    unique?: Record<string, string[]>;
    /** Return a failure to make a request fail. `n` counts from 0. */
    failWhen?: (request: FakeRequest, n: number) => Failure | undefined;
    /** Files in storage, as `bucket/path`. A missing one cannot be downloaded. */
    files?: Record<string, string | Uint8Array>;
    /** When a file was added, as `bucket/path`. Otherwise it is new. */
    fileDates?: Record<string, string>;
    /** Database functions. Throw an Error to make one refuse. */
    rpc?: Record<string, (args: never, tables: Record<string, Row[]>) => unknown>;
    /** Answers requests to other websites, such as an AI provider. */
    other?: (url: URL, request: Request) => Response | Promise<Response>;
  } = {}
) {
  process.env.NEXT_PUBLIC_SUPABASE_URL = URL_BASE;
  process.env.SUPABASE_SECRET_KEY = "test-key";
  process.env.SMTP_HOST = "smtp.test";
  process.env.SMTP_FROM = "school@example.com";

  process.env.SESSION_SECRET = "a-session-secret-for-tests-only-0123456789";

  const tables: Record<string, Row[]> = structuredClone(seed);
  const requests: FakeRequest[] = [];
  const files = { ...options.files };
  let nextId = 900_000;

  const json = (body: unknown, status = 200) =>
    new Response(body === undefined ? null : JSON.stringify(body), {
      status,
      headers: { "content-type": "application/json" },
    });

  function passes(value: unknown, rule: string): boolean {
    if (rule.startsWith("not.")) return !passes(value, rule.slice(4));
    const [, operator, operand] = rule.match(/^(\w+)\.([^]*)$/) ?? [];
    if (operator === "is") return String(value ?? null) === operand;
    if (operator === "in") {
      return operand.slice(1, -1).replaceAll('"', "").split(",").includes(String(value));
    }
    if (operator === "eq") return String(value) === operand;
    if (operator === "neq") return value != null && String(value) !== operand;
    if (["gt", "gte", "lt", "lte"].includes(operator)) {
      if (value == null) return false;
      const isNumber = typeof value === "number";
      const a = isNumber ? value : comparable(String(value));
      const b = isNumber ? Number(operand) : comparable(operand);
      if (operator === "gt") return a > b;
      if (operator === "gte") return a >= b;
      return operator === "lt" ? a < b : a <= b;
    }
    throw new Error(`fake-supabase does not know the filter ${rule}`);
  }

  function matches(row: Row, params: URLSearchParams): boolean {
    return [...params].every(
      ([column, rule]) =>
        // or=(a.is.null,a.lt.2026-01-01)
        column === "or"
          ? rule.slice(1, -1).split(",").some((part) => {
              const dot = part.indexOf(".");
              return passes(row[part.slice(0, dot)], part.slice(dot + 1));
            })
          : ["select", "order", "limit", "offset", "columns", "on_conflict"].includes(column) ||
            // The limit of joined rows, which a seeded row carries itself.
            column.endsWith(".limit") ||
            passes(row[column], rule)
    );
  }

  function rest(request: Request, url: URL, body: unknown) {
    const table = url.pathname.slice("/rest/v1/".length);
    const rows = (tables[table] ??= []);
    const found = rows.filter((row) => matches(row, url.searchParams));
    let result = found;

    if (request.method === "POST") {
      const unique = options.unique?.[table];
      const all = ([] as Row[]).concat(body as Row | Row[]);
      // An upsert changes the row that is already there.
      const merge =
        unique && request.headers.get("prefer")?.includes("resolution=merge-duplicates");
      const added = all.filter((row) => {
        const old =
          merge && rows.find((item) => unique.every((column) => item[column] === row[column]));
        if (old) Object.assign(old, row);
        return !old;
      });
      for (const row of added) {
        if (
          unique &&
          rows.some((old) => unique.every((column) => old[column] === row[column]))
        ) {
          return json(
            { message: "duplicate key value violates unique constraint", code: "23505" },
            409
          );
        }
      }
      const created_at = new Date().toISOString();
      result = added.map((row) => ({ id: uuid(nextId++), created_at, ...row }));
      rows.push(...result);
    } else if (request.method === "PATCH") {
      for (const row of found) Object.assign(row, body);
    } else if (request.method === "DELETE") {
      tables[table] = rows.filter((row) => !found.includes(row));
    }

    if (
      !["GET", "HEAD"].includes(request.method) &&
      !request.headers.get("prefer")?.includes("return=representation")
    ) {
      return json(undefined, request.method === "POST" ? 201 : 204);
    }
    if (request.method === "HEAD") {
      return new Response(null, {
        headers: { "content-range": `0-0/${found.length}` },
      });
    }
    const order = url.searchParams.get("order");
    if (order) {
      const rules = order.split(",").map((rule) => rule.split("."));
      result = [...result].sort((one, two) => {
        for (const [column, direction] of rules) {
          const [a, b] = [one[column], two[column]] as [string, string];
          if (a !== b) return (a > b ? 1 : -1) * (direction === "desc" ? -1 : 1);
        }
        return 0;
      });
    }
    const offset = Number(url.searchParams.get("offset") ?? 0);
    const limit = Number(url.searchParams.get("limit") ?? 1000);
    // Like the real service, never more than 1,000 rows at a time.
    result = result.slice(offset, offset + Math.min(limit, 1000));
    if (!request.headers.get("accept")?.includes("vnd.pgrst.object")) {
      return json(result);
    }
    return result.length === 1
      ? json(result[0])
      : json(
          {
            message: "JSON object requested, multiple (or no) rows returned",
            code: "PGRST116",
            details: `The result contains ${result.length} rows`,
          },
          406
        );
  }

  globalThis.fetch = async (input, init) => {
    const request = new Request(input, init);
    const url = new URL(request.url);
    if (url.origin !== URL_BASE) {
      if (options.other) return options.other(url, request);
      throw new Error(`Unexpected request: ${url}`);
    }

    const isJson = request.headers.get("content-type")?.includes("json");
    const text = isJson ? await request.text() : "";
    const body = text ? JSON.parse(text) : undefined;
    const entry: FakeRequest = {
      method: request.method,
      path: decodeURIComponent(url.pathname + url.search),
      ...(body !== undefined && { body }),
    };
    const failure = options.failWhen?.(entry, requests.length);
    requests.push(entry);
    if (failure) return json(failure, 400);

    if (url.pathname.startsWith("/rest/v1/rpc/")) {
      const name = url.pathname.slice("/rest/v1/rpc/".length);
      const work = options.rpc?.[name];
      if (!work) throw new Error(`fake-supabase does not know the function ${name}`);
      try {
        return json(work(body as never, tables) ?? null);
      } catch (error) {
        const { message, code = "P0001" } = error as Failure;
        return json({ message, code }, 400);
      }
    }
    if (url.pathname.startsWith("/rest/v1/")) return rest(request, url, body);
    if (url.pathname === "/auth/v1/admin/users") {
      return json({ id: uuid(nextId++), email: body.email });
    }
    if (url.pathname.startsWith("/auth/v1/admin/users/")) {
      return json({ id: url.pathname.split("/").at(-1) });
    }
    if (url.pathname.startsWith("/storage/v1/object/upload/sign/")) {
      return json({ url: `${url.pathname.slice("/storage/v1".length)}?token=upload-token` });
    }
    if (url.pathname === "/storage/v1/object/move") {
      const [from, to] = [body.sourceKey, body.destinationKey].map((key) => `${body.bucketId}/${key}`);
      if (!(from in files)) return json({ message: "Object not found", statusCode: "404" }, 400);
      files[to] = files[from];
      delete files[from];
      return json({ message: "Successfully moved" });
    }
    if (url.pathname.startsWith("/storage/v1/object/list/")) {
      // Like the real one: what is directly inside, and a folder has no date.
      const folder = `${url.pathname.slice("/storage/v1/object/list/".length)}/${body.prefix}/`;
      const inside = Object.keys(files).filter((path) => path.startsWith(folder));
      const names = [...new Set(inside.map((path) => path.slice(folder.length).split("/")[0]))];
      const now = new Date().toISOString();
      return json(
        names.slice(0, body.limit).map((name) => ({
          name,
          created_at: folder + name in files ? (options.fileDates?.[folder + name] ?? now) : null,
        }))
      );
    }
    if (url.pathname.startsWith("/storage/v1/object/") && request.method === "DELETE") {
      const bucket = url.pathname.slice("/storage/v1/object/".length);
      for (const path of body?.prefixes ?? []) delete files[`${bucket}/${path}`];
      return json([]);
    }
    if (url.pathname.startsWith("/storage/v1/object/") && request.method === "GET") {
      const file = files[url.pathname.slice("/storage/v1/object/".length)];
      return file === undefined
        ? json({ message: "Object not found", statusCode: "404" }, 400)
        : new Response(file as BodyInit);
    }
    if (url.pathname.startsWith("/storage/v1/object/")) {
      return json({ Key: url.pathname, Id: uuid(nextId++) });
    }
    throw new Error(`fake-supabase does not know ${entry.method} ${entry.path}`);
  };

  return { tables, requests, files };
}
