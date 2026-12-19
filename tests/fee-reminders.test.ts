import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";

import { callTool } from "@/lib/ai/tools/call";
import { planReminders } from "@/lib/fees/reminders";
import { confirmAction } from "@/lib/services/ai-actions";
import type { Actor } from "@/lib/services/core";
import { generateStudentFees, sendFeeReminders } from "@/lib/services/fees";
import { saveGuardianContact } from "@/lib/services/guardians";
import { fakeSupabase, uuid, type FakeRequest } from "@/tests/fake-supabase";
import { calls, resetCalls } from "./stand-ins.mjs";

const ADMIN: Actor = { role: "admin", userId: uuid(1) };
const [FIVE, SIX, A, B] = [10, 11, 12, 13].map(uuid);
const [ALI, SARA, OMAR, ZARA] = [20, 21, 22, 23].map(uuid);
const day = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString();
const chat = { source: "admin_chat" as const };

const student = (id: string, name: string, class_id: string, email: string | null, confirmed = true) => ({
  id, full_name: name, roll_number: name[0], status: "active", section_id: class_id === FIVE ? A : B,
  sections: { name: "A", class_id, classes: { name: class_id === FIVE ? "Class 5" : "Class 6" } },
  guardian_email: email, guardian_email_confirmed_at: email && confirmed ? day(-30) : null,
  guardian_phone: null, guardian_phone_confirmed_at: null,
});
const STUDENTS = [
  student(ALI, "Ali", FIVE, "khan@example.com"),
  student(SARA, "Sara", SIX, "Khan@example.com"),
  student(OMAR, "Omar", FIVE, "omar@example.com", false),
  student(ZARA, "Zara <b>", SIX, "zara@example.com"),
];
const fee = (n: number, of: (typeof STUDENTS)[number], extra: object = {}) => ({
  id: uuid(100 + n), student_id: of.id, students: of, month: 11, year: 2026, net_amount: 1000, status: "pending",
  due_date: day(-10).slice(0, 10), vehicle_id: null, reminded_at: null, fee_payments: [], ...extra,
});

function school(fees = [
  fee(1, STUDENTS[0], { status: "partial", fee_payments: [{ amount_paid: 400 }] }),
  fee(2, STUDENTS[1]),
  fee(3, STUDENTS[2]),
  fee(4, STUDENTS[3]),
  fee(5, STUDENTS[3], { due_date: day(3).slice(0, 10) }), // not due yet
  fee(6, STUDENTS[0], { status: "paid" }),
], failWhen?: (request: FakeRequest) => { message: string; code?: string } | undefined) {
  return fakeSupabase({
    ai_settings: [{ id: uuid(5), enabled: true, provider: "claude" }],
    students: STUDENTS, student_fees: fees, classes: [{ id: FIVE, name: "Class 5" }, { id: SIX, name: "Class 6" }],
    fee_structures: [
      { id: uuid(50), class_id: FIVE, academic_year: "2026-27", fee_type: "tuition", amount: 1000 },
      { id: uuid(51), class_id: SIX, academic_year: "2026-27", fee_type: "tuition", amount: 2000 },
    ],
  }, { failWhen });
}
const ids = (...numbers: number[]) => ({ student_fee_ids: numbers.map((n) => uuid(100 + n)) });
const sentTo = () => calls.mails.map((mail: { to: string }) => mail.to).sort();

beforeEach(resetCalls);

test("a class filter only creates fees for that class", async () => {
  const db = school([]);
  const input = { academic_year: "2026-27", month: 12, year: 2026, due_date: "2026-12-10" };
  const one = await generateStudentFees(ADMIN, { ...input, class_id: FIVE });
  assert.ok(one.ok);
  assert.deepEqual(db.tables.student_fees.map((row) => row.student_id).sort(), [ALI, OMAR].sort());
  const other = await generateStudentFees(ADMIN, { ...input, class_id: uuid(77) });
  assert.equal(!other.ok && other.error, "This class has no tuition fee for that academic year.");
  const all = await generateStudentFees(ADMIN, { ...input, month: 1, class_id: "" });
  assert.ok(all.ok && all.data?.created === 4);

  // The preview says so when the whole school is meant.
  const result = await callTool(ADMIN, "generate_fees", input, chat);
  assert.ok(result.ok);
  assert.match(JSON.stringify(db.tables.ai_actions.at(-1)), /every class in the school/);
});

test("one email per parent, only for overdue fees and confirmed emails", async () => {
  const db = school();
  const plan = await planReminders();
  assert.ok(!("error" in plan));
  assert.deepEqual(plan.parents.map(({ email, total }) => [email, total]), [["khan@example.com", 1600], ["zara@example.com", 1000]]);
  assert.equal(plan.noEmail.length, 1);
  const onlyFive = await planReminders({ classId: FIVE });
  assert.ok(!("error" in onlyFive) && onlyFive.parents[0].total === 600);

  const result = await sendFeeReminders(ADMIN, ids(1, 2, 3, 4, 5, 6));
  assert.ok(result.ok && result.message === "Sent 2 reminder email(s).");
  assert.deepEqual(sentTo(), ["khan@example.com", "zara@example.com"]);
  const zara = calls.mails.find((mail: { to: string }) => mail.to === "zara@example.com") as unknown as { html: string };
  assert.ok(zara.html.includes("Zara &lt;b&gt;") && !zara.html.includes("<b>"));
  assert.deepEqual(db.tables.student_fees.filter((row) => row.reminded_at).map((row) => row.id), [101, 102, 104].map(uuid));
});

test("nobody is emailed twice within a week", async () => {
  school();
  const [one, two] = await Promise.all([sendFeeReminders(ADMIN, ids(1, 2, 4)), sendFeeReminders(ADMIN, ids(1, 2, 4))]);
  assert.ok(one.ok || two.ok);
  assert.equal(calls.mails.length, 2);
  assert.equal((await sendFeeReminders(ADMIN, ids(1, 2, 4))).ok, false);
  assert.equal(calls.mails.length, 2);

  resetCalls();
  school([fee(1, STUDENTS[0], { reminded_at: day(-8) }), fee(4, STUDENTS[3], { reminded_at: day(-6) })]);
  assert.ok((await sendFeeReminders(ADMIN, ids(1, 4))).ok);
  assert.deepEqual(sentTo(), ["khan@example.com"]);
});

test("a refused email can be sent again, an unclear one cannot", async () => {
  const db = school();
  calls.refuseMail = ((mail: { to: string }) =>
    mail.to.startsWith("zara")
      ? Object.assign(new Error("mailbox full"), { code: "EENVELOPE", responseCode: 550 })
      : Object.assign(new Error("lost"), { code: "ESOCKET", command: "DATA" })) as never;
  const result = await sendFeeReminders(ADMIN, ids(1, 2, 4));
  assert.ok(result.ok);
  assert.match(result.message, /Not sent, please try again: the parent of Zara/);
  assert.match(result.message, /may or may not have arrived: the parent of Ali/);
  const marked = db.tables.student_fees.filter((row) => row.reminded_at).map((row) => row.id);
  assert.deepEqual(marked, [101, 102].map(uuid));

  calls.refuseMail = undefined;
  assert.ok((await sendFeeReminders(ADMIN, ids(1, 2, 4))).ok);
  assert.deepEqual(sentTo(), ["zara@example.com"]);
});

test("a run has a limit, and a missing column is explained", async () => {
  const many = Array.from({ length: 53 }, (_, n) => fee(n, { ...STUDENTS[0], guardian_email: `p${n}@example.com` }));
  school(many);
  const plan = await planReminders();
  assert.ok(!("error" in plan) && plan.parents.length === 50 && plan.waiting === 3);

  school([], ({ path }) => (path.includes("student_fees") ? { message: "no column", code: "42703" } : undefined));
  const missing = await planReminders();
  assert.ok("error" in missing && missing.error.includes("phase7_fee_reminders.sql"));
});

test("the tool emails exactly the parents in the preview", async () => {
  const db = school();
  const result = await callTool(ADMIN, "send_fee_reminders", {}, chat);
  assert.ok(result.ok);
  const action = db.tables.ai_actions[0] as { id: string; input: unknown; preview: { items: string[]; warning: string } };
  assert.deepEqual(action.input, ids(1, 2, 4));
  assert.equal(action.preview.items.length, 2);
  assert.match(action.preview.warning, /no confirmed guardian email: Omar/);
  assert.equal(calls.mails.length, 0);

  // Somebody becomes overdue after the preview: not emailed by this action.
  db.tables.student_fees.push(fee(9, { ...STUDENTS[2], guardian_email_confirmed_at: day(-1) }));
  const clicks = await Promise.all([confirmAction(ADMIN, { id: action.id }), confirmAction(ADMIN, { id: action.id })]);
  assert.equal(clicks.filter(({ ok }) => ok).length, 1);
  assert.deepEqual(sentTo(), ["khan@example.com", "zara@example.com"]);
});

test("a new guardian contact is not confirmed by itself", async () => {
  const db = school();
  const ali = () => db.tables.students[0];
  const save = (input: object) => saveGuardianContact(ADMIN, { student_id: ALI, ...input });

  assert.ok((await save({ guardian_phone: "0092 300-1234567", phone_confirmed: true })).ok);
  assert.equal(ali().guardian_phone, "+923001234567");
  assert.ok(ali().guardian_phone_confirmed_at);
  assert.equal(ali().guardian_email, "khan@example.com"); // not given, so kept
  const since = ali().guardian_email_confirmed_at;
  assert.ok((await save({ guardian_email: " Khan@Example.com ", email_confirmed: true })).ok);
  assert.equal(ali().guardian_email_confirmed_at, since);
  assert.ok((await save({ guardian_email: "new@example.com" })).ok);
  assert.equal(ali().guardian_email_confirmed_at, null);
  assert.ok((await save({ guardian_email: "", email_confirmed: true })).ok);
  assert.deepEqual([ali().guardian_email, ali().guardian_email_confirmed_at], [null, null]);

  const local = await save({ guardian_phone: "0300 1234567" });
  assert.match(!local.ok ? local.error : "", /country code/);
  assert.equal((await save({ guardian_email: "nope" })).ok, false);

  // The tool shows the change of confirmation and warns.
  const tool = await callTool(ADMIN, "set_guardian_contact", { student_id: ALI, guardian_phone: "+923009999999" }, chat);
  assert.ok(tool.ok);
  const preview = JSON.stringify(db.tables.ai_actions.at(-1)!.preview);
  assert.match(preview, /"Phone is confirmed","value":"No","before":"Yes"/);
});
