import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";

import { GET } from "@/app/api/notifications/route";
import { SESSION_COOKIE, signSession, type UserRole } from "@/lib/auth/jwt";
import { isWeekend, schoolDay } from "@/lib/utils/school-day";
import { fakeSupabase, uuid } from "@/tests/fake-supabase";
import { calls, resetCalls } from "./stand-ins.mjs";

const [ADMIN, SARA, TEACHER_ID, SECTION] = [1, 2, 3, 4].map(uuid);
const people = {
  profiles: [{ id: ADMIN, role: "admin" }, { id: SARA, role: "teacher", is_active: true }],
  teachers: [{ id: TEACHER_ID, profile_id: SARA }],
};
const ask = async (sub: string, role: UserRole) => {
  calls.cookies = { [SESSION_COOKIE]: await signSession({ sub, role, email: "x@example.com" }) };
  const response = await GET();
  return { status: response.status, list: await response.json() };
};
const texts = (list: { text: string }[]) => list.map((item) => item.text);

beforeEach(resetCalls);

test("an admin hears what waits for an admin, and nothing that is done", async () => {
  const later = new Date(Date.now() + 3_600_000).toISOString();
  fakeSupabase({
    ...people,
    admissions: ["pending", "pending", "approved"].map((status, n) => ({ id: uuid(20 + n), status })),
    ai_actions: [
      { id: uuid(30), status: "proposed", source: "webhook", expires_at: later },
      { id: uuid(31), status: "proposed", source: "webhook", expires_at: "2026-01-01T00:00:00Z" },
      { id: uuid(32), status: "proposed", source: "admin_chat", expires_at: later },
      { id: uuid(33), status: "done", source: "webhook", expires_at: later },
    ],
    school_documents: [
      { id: uuid(40), status: "failed", audience: "admin", deleted_at: null }, { id: uuid(41), status: "failed", audience: "admin", deleted_at: later },
      { id: uuid(42), status: "failed", audience: "teacher", created_by: SARA, deleted_at: null },
    ],
  });
  assert.deepEqual(texts((await ask(ADMIN, "admin")).list), [
    "2 admissions are waiting for your answer",
    "1 AI request needs your Confirm",
    "1 school document could not be read",
  ]);
});

test("one that cannot be read does not hide the others, and a full failure is told", async (t) => {
  t.mock.method(console, "error", () => {});
  const seed = { ...people, admissions: [{ id: uuid(20), status: "pending" }] };
  fakeSupabase(seed, { failWhen: (r) => (r.path.includes("school_documents") ? { message: "no table" } : undefined) });
  assert.deepEqual(texts((await ask(ADMIN, "admin")).list), ["1 admission is waiting for your answer"]);
  fakeSupabase(seed, { failWhen: (r) => (r.path.includes("/profiles") ? undefined : { message: "down" }) });
  assert.equal((await ask(ADMIN, "admin")).status, 500);
});

test("a teacher hears about their own tests and attendance", async (t) => {
  // A Wednesday, 01:30 in the night at the school and still Tuesday in London.
  t.mock.timers.enable({ apis: ["Date"], now: Date.parse("2026-12-15T20:30:00Z") });
  const quiz = (n: number, title: string, test_date: string, marks = 0, teacher_id = TEACHER_ID) => ({
    id: uuid(n), title, test_date, teacher_id, test_marks: Array(marks).fill({ id: uuid(90) }),
  });
  const seed = {
    ...people,
    tests: [
      quiz(50, "Old", "2026-10-01"), quiz(51, "Forgotten", "2026-12-10"), quiz(52, "Marked", "2026-12-11", 1),
      quiz(53, "Now", "2026-12-16"), quiz(54, "Next", "2026-12-17"), quiz(55, "Far", "2026-12-25"),
      quiz(56, "Not mine", "2026-12-10", 0, uuid(99)),
    ],
    section_head_teachers: [
      { id: uuid(60), section_id: SECTION, teacher_id: TEACHER_ID, type: "permanent", expires_at: null, sections: { name: "A", classes: { name: "Class 5" } } },
    ],
    student_attendance: [{ id: uuid(70), section_id: SECTION, date: "2026-12-15" }],
    school_documents: [SARA, uuid(99)].map((created_by, n) => ({ id: uuid(80 + n), status: "failed", audience: "teacher", created_by, deleted_at: null })),
  };
  fakeSupabase(seed);
  const tests = ["“Forgotten” has no marks yet", "“Now” is today", "“Next” is tomorrow", "1 document of yours could not be read"];
  assert.deepEqual(texts((await ask(SARA, "teacher")).list), [
    "Today's attendance of Class 5 – A is not marked", ...tests,
  ]);
  fakeSupabase({ ...seed, student_attendance: [{ id: uuid(71), section_id: SECTION, date: "2026-12-16" }] });
  assert.deepEqual(texts((await ask(SARA, "teacher")).list), tests);
});

test("nobody else gets an answer", async () => {
  fakeSupabase({ ...people, profiles: [{ id: SARA, role: "teacher", is_active: false }] });
  assert.equal((await GET()).status, 403);
  assert.equal((await ask(SARA, "teacher")).status, 403);
  assert.equal((await ask(ADMIN, "admin")).status, 403);
});

test("the school's day, and its weekend", () => {
  const night = Date.parse("2026-12-18T19:30:00Z");
  assert.deepEqual([schoolDay(0, night), schoolDay(1, night), schoolDay(-30, night)], ["2026-12-19", "2026-12-20", "2026-11-19"]);
  assert.deepEqual(["2026-12-18", "2026-12-19", "2026-12-20", "2026-12-21"].map(isWeekend), [false, true, true, false]);
});
