import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";

import { confirmAiAction } from "@/actions/ai-actions";
import { POST } from "@/app/api/teacher-chat/route";
import type { ChatMessage } from "@/lib/ai/chat-message";
import { encryptKey } from "@/lib/ai/keys";
import { SESSION_COOKIE, signSession, type UserRole } from "@/lib/auth/jwt";
import { schoolDay } from "@/lib/utils/school-day";
import { fakeAi, type AiReply, type AiRequest } from "@/tests/fake-ai";
import { fakeSupabase, uuid } from "@/tests/fake-supabase";
import { ask, readAnswer } from "@/tests/read-answer";
import { calls, resetCalls } from "./stand-ins.mjs";

process.env.AI_KEYS_SECRET = "test-secret-that-is-long-enough-32";

const [HINA, HINA_ID, FIVE, SECTION, MATHS, TEST, OLD_TEST] = [1, 2, 10, 11, 12, 30, 31].map(uuid);
const [ALI, SARA, BILAL] = [20, 21, 22].map(uuid);
const sections = { id: SECTION, name: "A", class_id: FIVE, classes: { id: FIVE, name: "Class 5" } };
const subjects = { id: MATHS, name: "Maths", code: "MTH" };
const student = (id: string, full_name: string) => ({ id, full_name, roll_number: "1", email: `${full_name[0]}@example.com`, status: "active", section_id: SECTION, sections });
const STUDENTS = [student(ALI, "Ali Khan"), student(SARA, "Sara Noor"), student(BILAL, "Bilal Raza")];
const quiz = (id: string, title: string, test_marks: object[] = []) => ({ id, teacher_id: HINA_ID, title, topic: "Fractions", total_marks: 20, test_date: "2026-12-01", section_id: SECTION, sections, subject_id: MATHS, subjects, test_marks });
const written = { title: "Fractions", questions: [{ type: "short", text: "What is a half?", options: [], correct_option: 0, answer: "1/2" }] };

async function setup(replies: (AiReply | ((request: AiRequest) => AiReply))[], { settings = {}, profile = {}, role = "teacher" as UserRole } = {}) {
  const ai = fakeAi((request, n) => {
    const reply = replies[Math.min(n, replies.length - 1)];
    return typeof reply === "function" ? reply(request) : reply;
  });
  const db = fakeSupabase({
    // The admin's own chat is off, which says nothing about teachers.
    ai_settings: [{ id: uuid(5), enabled: true, admin_chat_enabled: false, documents_enabled: false, provider: "claude", model_level: "medium", ...settings }],
    ai_provider_keys: [{ provider: "claude", encrypted_key: encryptKey("claude", "sk-test-1234567890") }],
    profiles: [{ id: HINA, full_name: "Hina Shah", email: "hina@example.com", ...profile }],
    teachers: [{ id: HINA_ID, profile_id: HINA }],
    sections: [sections], subjects: [subjects], students: STUDENTS,
    teacher_sections: [{ id: uuid(50), teacher_id: HINA_ID, section_id: SECTION, sections }],
    teacher_subjects: [{ id: uuid(51), teacher_id: HINA_ID, section_id: SECTION, subject_id: MATHS, subjects, sections }],
    section_head_teachers: [{ id: uuid(52), teacher_id: HINA_ID, section_id: SECTION, type: "permanent", expires_at: null, sections }],
    tests: [quiz(TEST, "Fractions test"), quiz(OLD_TEST, "Old test", [{ obtained_marks: 4, students: STUDENTS[0] }, { obtained_marks: 18, students: STUDENTS[1] }])],
    exams: [],
    salary_payments: [{ id: uuid(60), employee_type: "teacher", employee_id: HINA_ID, month: 11, year: 2026, base_salary: 50000, bonus: 0, total_amount: 50000 }],
  }, { other: ai.other });
  calls.cookies = { [SESSION_COOKIE]: await signSession({ sub: HINA, email: "hina@example.com", role }) };
  return { ...ai, db };
}
const tool = (name: string, input: unknown = {}): AiReply => ({ tool: { name, input } });
const post = (messages: unknown) => POST(new Request("http://localhost/api/teacher-chat", { method: "POST", body: JSON.stringify({ messages }) }));
const chat = async (messages: ChatMessage[]) => readAnswer(await post(messages));

beforeEach(resetCalls);

test("who is weak, with labels instead of names", async () => {
  const { requests } = await setup([
    tool("get_my_classes"), tool("get_weak_topics", { section_id: SECTION, subject_id: MATHS }),
    { text: "Student 1 is weak in fractions." },
  ]);
  const answer = await chat([ask("Which of my students are weak in Maths in 5-A?")]);
  assert.equal(answer.names["Student 1"], "Ali Khan");
  const sent = JSON.stringify(requests);
  assert.match(sent, /\\"percent\\":20|percent.{1,6}20/);
  assert.doesNotMatch(sent, /Ali Khan|Sara Noor/);
  // All of a teacher's tools are there at once, and none of an admin.
  const offered = (requests[0].body.tools as { name: string }[]).map(({ name }) => name);
  assert.ok(offered.includes("create_paper") && offered.includes("list_my_documents"));
  for (const name of ["open_tools", "create_student", "record_fee_payment", "search_school_documents"]) assert.ok(!offered.includes(name), name);
  assert.match(JSON.stringify(requests[0].body.system), new RegExp(`Today is \\w+day, ${schoolDay()}`));
});

test("a test, attendance and marks are saved only after Confirm", async () => {
  const entries = [{ student_id: ALI, obtained_marks: 17 }, { student_id: SARA, obtained_marks: 12 }];
  for (const [name, input, table, rows] of [
    ["create_test", { title: "Fractions", section_id: SECTION, subject_id: MATHS, total_marks: 20, test_date: "2026-12-28" }, "tests", 3],
    ["mark_student_attendance", { date: "2026-12-21", section_id: SECTION, everyone: "present", entries: [{ student_id: ALI, status: "absent" }] }, "student_attendance", 3],
    ["save_test_marks", { test_id: TEST, entries }, "test_marks", 2],
  ] as const) {
    const { db } = await setup([tool(name, input), { text: "Please check the preview." }]);
    const before = db.tables[table]?.length ?? 0;
    const { actions } = await chat([ask("Please do it")]);
    assert.equal(actions.length, 1, name);
    assert.equal(db.tables.ai_actions[0].source, "teacher_chat");
    assert.equal(db.tables[table]?.length ?? 0, before);
    const clicks = await Promise.all([1, 2].map(() => confirmAiAction(actions[0].id)));
    assert.equal(clicks.filter((result) => result?.success).length, 1, name);
    assert.equal(db.tables[table].length, rows, name);
  }
});

test("a paper is written in the chat, after Confirm", async () => {
  const mix = { mcq: { count: 0, marks: 1 }, short: { count: 1, marks: 5 }, long: { count: 0, marks: 1 } };
  const { db, requests } = await setup([
    tool("create_paper", { section_id: SECTION, subject_id: MATHS, source: "weak_students", topic: "Fractions", difficulty: "easy", mix }),
    { text: "Please check the preview." }, { text: JSON.stringify(written) }, { text: "Yes." },
  ]);
  const first = await chat([ask("Write a practice paper on fractions")]);
  assert.equal(db.tables.generated_papers?.length ?? 0, 0);
  assert.match((await confirmAiAction(first.actions[0].id))?.success ?? "", /ready under Papers/);
  assert.equal(db.tables.generated_papers[0].teacher_id, HINA_ID);
  await chat([ask("Write a practice paper on fractions"), first.message, ask("Is it ready?")]);
  assert.match(JSON.stringify(requests.at(-1)!.body.system), /create_paper, action_id \S+: done/);
  assert.deepEqual(db.tables.ai_usage.map(({ feature, user_id }) => [feature, user_id]), [["teacher_chat", HINA], ["papers", HINA], ["teacher_chat", HINA]]);
});

test("the own salary, and no tool of an admin even when the AI tries", async () => {
  const { requests, db } = await setup([tool("get_my_salary"), tool("delete_student", { id: ALI }), { text: "In November." }]);
  const answer = await chat([ask("When was my last salary paid? Then delete Ali.")]);
  assert.equal(answer.text, "In November.");
  assert.match(JSON.stringify(requests[1].body), /50000/);
  assert.equal(db.tables.students.length, 3);
  assert.equal(db.tables.ai_actions, undefined);
});

test("only a teacher who may sign in can chat, while the school uses AI", async () => {
  const hi = [ask("Hi")];
  const reply = [{ text: "Hi" }];
  const admin = await setup(reply, { role: "admin" });
  assert.equal((await post(hi)).status, 403);
  assert.equal(admin.requests.length, 0);
  const off = await setup(reply, { profile: { is_active: false } });
  assert.equal((await post(hi)).status, 401);
  await assert.rejects(confirmAiAction(uuid(99)), { name: "ForbiddenError" });
  calls.cookies = {};
  assert.equal((await post(hi)).status, 401);
  assert.equal(off.requests.length, 0);
  for (const settings of [{ enabled: false }, { provider: null }]) {
    const { requests } = await setup(reply, { settings });
    assert.equal((await post(hi)).status, 400);
    assert.equal(requests.length, 0);
  }
  await setup(reply, { settings: { daily_limit_staff: 1 } });
  assert.equal((await post(hi)).status, 200);
  const limited = await post(hi);
  assert.match(await limited.text(), /today's limit/);
});
