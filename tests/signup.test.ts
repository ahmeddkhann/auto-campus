import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";

import { signup } from "@/actions/auth";
import { fakeSupabase, uuid } from "@/tests/fake-supabase";
import { calls, resetCalls } from "./stand-ins.mjs";

process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "test-key";

beforeEach(resetCalls);

const send = () => {
  const form = new FormData();
  form.set("fullName", "New Person");
  form.set("email", "new@example.com");
  form.set("password", "long-enough-1");
  return signup(null, form);
};
const madeAccount = (db: ReturnType<typeof fakeSupabase>) =>
  db.requests.some(({ method, path }) => method === "POST" && path.startsWith("/auth/"));

test("signup is refused once there is an admin", async () => {
  const db = fakeSupabase({ profiles: [{ id: uuid(1), role: "admin" }] });
  assert.match((await send())?.error ?? "", /already has an admin/);
  assert.equal(madeAccount(db), false);
  assert.equal(calls.mails.length, 0);
});

test("signup is refused when it cannot check for an admin", async (t) => {
  t.mock.method(console, "error", () => {});
  const db = fakeSupabase({}, { failWhen: () => ({ message: "down" }) });
  assert.match((await send())?.error ?? "", /could not be created/);
  assert.equal(madeAccount(db), false);
});

test("the first admin can still sign up", async (t) => {
  t.mock.method(console, "error", () => {});
  const db = fakeSupabase({ profiles: [{ id: uuid(2), role: "teacher" }] });
  await send().catch(() => {}); // Ends with a redirect.
  assert.equal(db.tables.profiles.filter(({ role }) => role === "admin").length, 1);
});
