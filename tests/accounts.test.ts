import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";

import { NextRequest } from "next/server.js";

import { login } from "@/actions/auth";
import { mayUseApp } from "@/lib/auth/access";
import { SESSION_COOKIE, signSession, type UserRole } from "@/lib/auth/jwt";
import { adminActor, getTeacherIdForAuth, teacherActor, verifySession } from "@/lib/dal/auth";
import { getDashboardCounts, listRecentActivity } from "@/lib/dal/dashboard";
import { setAccountActive } from "@/lib/services/accounts";
import type { Actor } from "@/lib/services/core";
import { proxy } from "@/proxy";
import { fakeSupabase, uuid } from "@/tests/fake-supabase";
import { calls, resetCalls } from "./stand-ins.mjs";

process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "test-key";

const [ME, OTHER, SARA, PUPIL] = [1, 2, 3, 4].map(uuid);
const ADMIN: Actor = { role: "admin", userId: ME };

const school = (sara: object = {}, options = {}) =>
  fakeSupabase(
    {
      profiles: [
        { id: ME, role: "admin", full_name: "Me", email: "me@example.com" },
        { id: OTHER, role: "admin", full_name: "Other", is_active: true },
        { id: SARA, role: "teacher", full_name: "Sara", is_active: true, ...sara },
        { id: PUPIL, role: "student", full_name: "Ali", is_active: true },
      ],
      teachers: [{ id: uuid(30), profile_id: SARA }],
    },
    options
  );
const bans = (db: ReturnType<typeof fakeSupabase>) =>
  db.requests
    .filter((r) => r.path.startsWith("/auth/v1/admin/users/"))
    .map((r) => (r.body as { ban_duration: string }).ban_duration);
const signIn = async (sub: string, role: UserRole) => {
  const token = await signSession({ sub, role, email: "x@example.com" });
  calls.cookies = { [SESSION_COOKIE]: token };
  return token;
};

beforeEach(resetCalls);

test("a teacher or another admin is switched off and on again", async () => {
  const db = school();
  for (const id of [SARA, OTHER]) {
    const off = await setAccountActive(ADMIN, { id, active: false });
    assert.ok(off.ok);
    assert.equal(db.tables.profiles.find((row) => row.id === id)?.is_active, false);
    assert.ok((await setAccountActive(ADMIN, { id, active: true })).ok);
    assert.equal(db.tables.profiles.find((row) => row.id === id)?.is_active, true);
  }
  assert.deepEqual(bans(db), ["876000h", "none", "876000h", "none"]);
});

test("nobody switches off themselves, a student or someone unknown, and a teacher switches nobody", async () => {
  const db = school();
  for (const id of [ME, PUPIL, uuid(99), null]) {
    assert.equal((await setAccountActive(ADMIN, { id, active: false })).ok, false);
  }
  await assert.rejects(
    setAccountActive({ role: "teacher", userId: SARA }, { id: OTHER, active: false }),
    { name: "ForbiddenError" }
  );
  assert.deepEqual(bans(db), []);
});

test("when it cannot be saved, the login is put back", async (t) => {
  t.mock.method(console, "error", () => {});
  const db = school({}, {
    failWhen: (r: { method: string }) => (r.method === "PATCH" ? { message: "down" } : undefined),
  });
  assert.equal((await setAccountActive(ADMIN, { id: SARA, active: false })).ok, false);
  assert.deepEqual(bans(db), ["876000h", "none"]);
});

test("somebody switched off is stopped everywhere, at once", async () => {
  school({ is_active: false });
  const token = await signIn(SARA, "teacher");
  assert.equal((await verifySession()).profile, null);
  assert.equal(await getTeacherIdForAuth(), null);
  await assert.rejects(teacherActor(), { name: "ForbiddenError" });

  const answer = await proxy(
    new NextRequest("http://school.test/teacher/students", {
      headers: { cookie: `${SESSION_COOKIE}=${token}` },
    })
  );
  assert.equal(answer.headers.get("location"), "http://school.test/login");
  assert.match(answer.headers.get("set-cookie") ?? "", /^session=;/);
});

test("everyone else goes on, also before the column exists", async () => {
  school();
  const token = await signIn(ME, "admin");
  assert.deepEqual(await adminActor(), ADMIN);
  await assert.rejects(teacherActor(), { name: "ForbiddenError" });
  const answer = await proxy(
    new NextRequest("http://school.test/admin", { headers: { cookie: `${SESSION_COOKIE}=${token}` } })
  );
  assert.equal(answer.headers.get("location"), null);
});

test("a deleted person is stopped, and a database failure signs nobody out", async (t) => {
  t.mock.method(console, "error", () => {});
  school();
  assert.equal(await mayUseApp(uuid(99)), false);
  school({}, { failWhen: () => ({ message: "down" }) });
  assert.equal(await mayUseApp(ME), true);
});

test("somebody switched off cannot sign in", async () => {
  const form = new FormData();
  form.set("email", "sara@example.com");
  form.set("password", "secret-123");
  for (const banned of [true, false]) {
    school({ is_active: false });
    const inner = globalThis.fetch;
    globalThis.fetch = async (input, init) => {
      const { pathname } = new URL(new Request(input, init).url);
      if (pathname === "/auth/v1/logout") return new Response(null, { status: 204 });
      if (pathname !== "/auth/v1/token") return inner(input, init);
      return banned
        ? Response.json({ error_code: "user_banned", msg: "User is banned" }, { status: 400 })
        : Response.json({
            access_token: "a.b.c", refresh_token: "r", token_type: "bearer", expires_in: 3600,
            user: { id: SARA, email: "sara@example.com" },
          });
    };
    assert.match((await login(null, form))?.error ?? "", /switched off/);
    assert.equal(calls.cookies[SESSION_COOKIE as never], undefined);
  }
});

// The dashboard -------------------------------------------------------------------

test("the dashboard counts waiting admissions and shows the newest things first", async (t) => {
  t.mock.method(console, "error", () => {});
  const at = (day: number) => `2026-12-${day}T08:00:00+00:00`;
  const seed = {
    admissions: [
      { id: uuid(40), student_name: "Hina", status: "pending", submitted_at: at(14) },
      { id: uuid(41), student_name: "Omar", status: "approved", submitted_at: at(10) },
    ],
    students: [{ id: uuid(42), full_name: "Ali", created_at: at(12) }],
    teachers: [{ id: uuid(43), profiles: { full_name: "Sara" }, created_at: at(11) }],
    fee_payments: [
      { id: uuid(44), amount_paid: 2500, created_at: at(13), student_fees: { students: { full_name: "Zara" } } },
    ],
  };
  fakeSupabase(seed);
  assert.equal((await getDashboardCounts()).pending, 1);
  const list = await listRecentActivity(4);
  assert.deepEqual(list.map((item) => item.text.split(" ")[0]), ["Hina", "Zara", "Ali", "Sara"]);
  assert.match(list[1].text, /2,500/);

  // A number that cannot be read is never shown as 0.
  fakeSupabase(seed, {
    failWhen: (r) => (r.path.includes("admissions") ? { message: "down" } : undefined),
  });
  const counts = await getDashboardCounts();
  assert.deepEqual([counts.pending, counts.students], [null, 1]);
});
