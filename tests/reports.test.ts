import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";

import { encryptKey } from "@/lib/ai/keys";
import { unknownNumbers } from "@/lib/reports/commentary";
import { getFinancialReport } from "@/lib/reports/finance";
import { runList } from "@/lib/reports/lists";
import { monthsOf } from "@/lib/reports/period";
import type { Actor } from "@/lib/services/core";
import { createList, summariseFinances } from "@/lib/services/reports";
import { fakeAi, type AiRequest, type AiReply } from "@/tests/fake-ai";
import { fakeSupabase, uuid } from "@/tests/fake-supabase";
import { resetCalls } from "./stand-ins.mjs";

process.env.AI_KEYS_SECRET = "test-secret-that-is-long-enough-32";

const ADMIN: Actor = { role: "admin", userId: uuid(1) };
const TEACHER: Actor = { role: "teacher", userId: uuid(2) };
const [CLASS_8, CLASS_9, MATHS, URDU] = [10, 11, 12, 13].map(uuid);
const T = [20, 21].map(uuid);
const S = [30, 31, 32, 33].map(uuid);

const student = (id: string, full_name: string, class_id = CLASS_8, name = "Class 8") => ({
  id, full_name, roll_number: id.slice(-2), section_id: uuid(40), status: "active",
  sections: { name: "A", class_id, classes: { name } },
});
const ALI = student(S[0], "Ali Khan");
const SARA = student(S[1], "Sara Noor");
const OMAR = student(S[2], "Omar Zaid", CLASS_9, "Class 9");

const teachers = [
  { id: T[0], employee_id: "T1", created_at: "2026-01-01", profiles: { full_name: "Hina Shah" } },
  { id: T[1], employee_id: "T2", created_at: "2026-01-02", profiles: { full_name: "Bilal Raza" } },
];
const absences = (teacher: number, days: string[]) =>
  days.map((date, index) => ({
    id: uuid(1000 + teacher * 100 + index),
    teacher_id: T[teacher], date, status: "absent", teachers: teachers[teacher],
  }));
const mark = (id: number, who: typeof ALI, subject_id: string, obtained_marks: number, total_marks: number) => ({
  id: uuid(id), students: who, obtained_marks,
  tests: { total_marks, subject_id, test_date: "2026-09-10", created_at: "2026-09-01" },
});

function school(
  reply: (request: AiRequest, n: number) => AiReply | { status: number } = () => ({ text: "Fine." }),
  extra: Record<string, Record<string, unknown>[]> = {}
) {
  const ai = fakeAi(reply);
  const db = fakeSupabase(
    {
      ai_settings: [{ id: uuid(5), enabled: true, provider: "claude", model_level: "medium" }],
      ai_provider_keys: [{ id: uuid(6), provider: "claude", encrypted_key: encryptKey("claude", "sk-test-1234567890"), key_hint: "7890" }],
      classes: [{ id: CLASS_8, name: "Class 8", sections: [] }, { id: CLASS_9, name: "Class 9", sections: [] }],
      subjects: [{ id: MATHS, name: "Maths", code: "MTH" }, { id: URDU, name: "Urdu", code: "URD" }],
      teachers,
      teacher_attendance: [
        ...absences(0, ["2026-09-01", "2026-09-02", "2026-09-03", "2026-09-04"]),
        // Four absences, but one of them is before the term.
        ...absences(1, ["2026-08-01", "2026-09-02", "2026-09-03", "2026-09-04"]),
      ],
      test_marks: [
        mark(50, ALI, MATHS, 10, 40),
        mark(51, ALI, URDU, 40, 40),
        mark(52, SARA, MATHS, 20, 40), // Exactly half is not below half.
        mark(53, OMAR, MATHS, 1, 40),
      ],
      exam_marks: [],
      ...extra,
    },
    { other: ai.other }
  );
  return { ...ai, db };
}

beforeEach(resetCalls);

test("a period is whole months in order, two years at most", () => {
  assert.equal((monthsOf({ from: "2025-11", to: "2026-02" }) as number[]).length, 4);
  for (const [from, to] of [["2026-03", "2026-02"], ["2024-01", "2026-01"], ["2026-13", "2026-13"], ["", ""]]) {
    assert.ok("error" in monthsOf({ from, to }), `${from} to ${to}`);
  }
});

test("the financial report matches a hand check", async () => {
  const fee = (n: number, who: string, net: number, off: number, month: number, paid: number[]) => ({
    id: uuid(n), student_id: who, net_amount: net, scholarship_discount: off, month, year: 2026,
    fee_payments: paid.map((amount_paid) => ({ amount_paid })),
  });
  school(undefined, {
    fee_payments: [
      { id: uuid(60), amount_paid: 1000.1, payment_date: "2026-03-01" },
      { id: uuid(61), amount_paid: 500.2, payment_date: "2026-04-30" },
      { id: uuid(62), amount_paid: 9999, payment_date: "2026-05-01" }, // After the period.
      { id: uuid(63), amount_paid: 9999, payment_date: "2026-02-28" }, // Before it.
    ],
    student_fines: [
      { id: uuid(64), amount: 50, is_paid: true, paid_at: "2026-04-02T09:00:00Z" },
      { id: uuid(65), amount: 70, is_paid: false, paid_at: null },
    ],
    salary_payments: [
      { id: uuid(66), base_salary: 900, bonus: 100, month: 3, year: 2026 },
      { id: uuid(67), base_salary: 900, bonus: 0, month: 5, year: 2026 },
    ],
    maintenance_costs: [
      { id: uuid(68), amount: 200, category: "Repairs", month: 4, year: 2026 },
      { id: uuid(69), amount: 300, category: null, month: 4, year: 2026 },
      { id: uuid(70), amount: 5, category: "Repairs", month: 3, year: 2026 },
    ],
    student_fees: [
      fee(71, S[0], 800, 200, 3, [500, 100]),
      fee(72, S[0], 800, 200, 4, []),
      fee(73, S[1], 1000, 0, 4, [1000]),
      fee(74, S[2], 1000, 0, 5, []),
    ],
  });
  assert.deepEqual(await getFinancialReport({ from: "2026-03", to: "2026-04" }), {
    income: { fees: 1500.3, fines: 50, total: 1550.3 },
    spending: { salaries: 900, bonuses: 100, maintenance: 505, total: 1505 },
    balance: 45.3,
    fees: { charged: 2600, outstanding: 1000, studentsOwing: 1, scholarships: 400 },
    maintenanceByCategory: [
      { category: "Other", amount: 300 },
      { category: "Repairs", amount: 205 },
    ],
    byMonth: [
      { month: "2026-03", income: 1000.1, spending: 1005, balance: -4.9 },
      { month: "2026-04", income: 550.2, spending: 500, balance: 50.2 },
    ],
  });
});

test("the financial report counts more rows than one answer holds", async () => {
  school(undefined, {
    fee_payments: Array.from({ length: 2500 }, (_, index) => ({
      id: uuid(5000 + index), amount_paid: 1, payment_date: "2026-03-05",
    })),
  });
  const report = await getFinancialReport({ from: "2026-03", to: "2026-03" });
  assert.ok(!("error" in report));
  assert.equal(report.income.fees, 2500);
});

test("figures that are not in the data are found", () => {
  const data = { income: 12500.5, month: "2026-04", rows: [{ student: "Student 7", marks: 12 }] };
  assert.deepEqual(unknownNumbers("Income was 12,500.5 in 2026. Student 7 got 12.", data, ["Student 7"]), []);
  assert.deepEqual(unknownNumbers("Income was 12,500 and Student 9 got 13.", data, ["Student 7"]), [12500, 9, 13]);
});

test("the AI summary gets totals only, and wrong figures are refused", async () => {
  const period = { from: "2026-03", to: "2026-03" };
  const good = school((_, n) => ({ text: n === 0 ? "Income was 777." : "Income was 0." }));
  const result = await summariseFinances(ADMIN, period);
  assert.ok(result.ok);
  assert.equal(result.data.text, "Income was 0.");
  assert.match(JSON.stringify(good.requests[1].body), /777/);

  school(() => ({ text: "Income was 777." }));
  const refused = await summariseFinances(ADMIN, period);
  assert.ok(!refused.ok);
  assert.match(refused.error, /report itself is correct/);
  await assert.rejects(summariseFinances(TEACHER, period));
});

test("teachers with more than 3 absences in a term", async () => {
  const { requests } = school((_, n) =>
    n === 0
      ? { tool: { name: "report_teacher_attendance", input: { min_absent: 4, from: "2026-09-01", to: "2026-12-31" } } }
      : { text: "Teacher 1 was absent on 4 days." }
  );
  const result = await createList(ADMIN, {
    request: "All teachers with more than 3 absences this term", from: "2026-09-01", to: "2026-12-31",
  });
  assert.ok(result.ok, !result.ok ? result.error : "");
  assert.deepEqual(result.data.rows.map((row) => row.teacher), ["Hina Shah"]);
  assert.equal(result.data.commentary, "Hina Shah was absent on 4 days.");
  assert.equal(result.data.filters.length, 3);
  // Names never reach the AI, and it can only use the list tools.
  assert.doesNotMatch(JSON.stringify(requests), /Hina|Bilal/);
  const offered = (requests[0].body.tools as { name: string }[]).map((tool) => tool.name);
  assert.ok(offered.every((name) => name.startsWith("report_") || /^list_(classes|subjects)$/.test(name)), offered.join());
});

test("Class 8 students below 50% in Maths", async () => {
  school((_, n) => [
    { tool: { name: "list_classes", input: {} } },
    { tool: { name: "list_subjects", input: {} } },
    { tool: { name: "report_student_marks", input: { class_id: CLASS_8, subject_id: MATHS, below_percent: 50 } } },
    { text: "Student 1 needs help." },
  ][n]);
  const result = await createList(ADMIN, { request: "Class 8 students scoring below 50% in Maths" });
  assert.ok(result.ok, !result.ok ? result.error : "");
  assert.deepEqual(
    result.data.rows.map(({ student: name, percent }) => [name, percent]), [["Ali Khan", 25]]
  );
  assert.match(JSON.stringify(result.data.filters), /Class 8.*Maths|Maths.*Class 8/);
  assert.equal(result.data.commentary, "Ali Khan needs help.");
});

test("the limit is compared before rounding", async () => {
  school(undefined, { test_marks: [mark(80, ALI, MATHS, 4996, 10000), mark(81, SARA, MATHS, 5000, 10000)] });
  const { rows } = await runList("report_student_marks", { below_percent: 50 });
  assert.deepEqual(rows.map((row) => row.student), ["Ali Khan"]);
});

test("a request we don't support says so", async () => {
  school(() => ({ text: "I cannot list students by height." }));
  const result = await createList(ADMIN, { request: "Students taller than 150 cm" });
  assert.ok(!result.ok);
  assert.equal(result.error, "I cannot list students by height.");
});

test("a refused filter never becomes a list", async () => {
  school((_, n) =>
    n === 0
      ? { tool: { name: "report_students", input: { height: 150 } } }
      : { text: "That filter does not exist." }
  );
  const result = await createList(ADMIN, { request: "Tall students" });
  assert.ok(!result.ok);
  assert.equal(result.error, "That filter does not exist.");
});

test("the list is still shown when its text fails", async () => {
  school((_, n) =>
    n === 0 ? { tool: { name: "report_students", input: {} } } : { text: "There are 999." },
    { students: [ALI, SARA] }
  );
  const result = await createList(ADMIN, { request: "All students" });
  assert.ok(result.ok, !result.ok ? result.error : "");
  assert.equal(result.data.rows.length, 2);
  assert.equal(result.data.commentary, null);
  assert.ok(result.data.problem);
});

test("a teacher cannot make lists, and nothing runs with AI off", async () => {
  const { requests } = school(undefined, { ai_settings: [{ id: uuid(5), enabled: false, provider: "claude" }] });
  await assert.rejects(createList(TEACHER, { request: "All students" }));
  const result = await createList(ADMIN, { request: "All students" });
  assert.ok(!result.ok);
  assert.equal(requests.length, 0);
});
