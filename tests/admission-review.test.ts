import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";

import { ageOn, createPlacer, documentKind } from "@/lib/admissions/placement";
import { unfairRule } from "@/lib/admissions/judge";
import { encryptKey } from "@/lib/ai/keys";
import { applyDecisions, reviewApplications } from "@/lib/services/admission-review";
import { approveAdmission } from "@/lib/services/admissions";
import { saveAdmissionRules } from "@/lib/services/classes";
import type { Actor } from "@/lib/services/core";
import { fakeAi, type AiReply } from "@/tests/fake-ai";
import { fakeSupabase, uuid, type FakeRequest } from "@/tests/fake-supabase";
import { resetCalls } from "./stand-ins.mjs";

process.env.AI_KEYS_SECRET = "test-secret-that-is-long-enough-32";

const ADMIN: Actor = { role: "admin", userId: uuid(1) };
const [CLASS, A, B] = [10, 11, 12].map(uuid);
const APPLICANTS = [20, 21, 22, 23].map(uuid);
const thisYear = new Date().getFullYear();

/** Turns `age` on January 1 this year, so the age is the same all year. */
const applicant = (n: number, name: string, age: number | null, extra: object = {}) => ({
  id: APPLICANTS[n], student_name: name, class_id: CLASS, classes: { name: "Class 1" }, status: "pending",
  date_of_birth: age === null ? null : `${thisYear - age}-01-01`, gender: "female", father_name: "Khalid Khan",
  email: `p${n}@example.com`, phone: "0300", previous_school: "City School", submitted_at: `2026-12-0${n + 1}`,
  documents: [{ path: "admissions/x", name: "Zara_Khan_birth_certificate.pdf" }], ...extra,
});
const answer = (decisions: Record<number, string>, unfair_rule = false) => ({
  text: JSON.stringify({
    unfair_rule,
    applicants: Object.entries(decisions).map(([n, decision]) => ({ applicant: `Applicant ${n}`, decision, reason: `Because ${n}.` })),
  }),
});

function school(
  reply: () => AiReply = () => answer({ 1: "approve", 2: "approve", 3: "approve", 4: "reject" }),
  extra: Record<string, Record<string, unknown>[]> = {},
  failWhen?: (request: FakeRequest) => { message: string } | undefined
) {
  const ai = fakeAi(reply);
  const sections = [{ id: A, name: "A", class_id: CLASS, capacity: 3 }, { id: B, name: "B", class_id: CLASS, capacity: 2 }];
  const db = fakeSupabase(
    {
      ai_settings: [{ id: uuid(5), enabled: true, provider: "claude", model_level: "medium" }],
      ai_provider_keys: [{ provider: "claude", encrypted_key: encryptKey("claude", "sk-test-1234567890") }],
      classes: [{ id: CLASS, name: "Class 1", sort_order: 1, min_age: 5, max_age: 7, sections }],
      sections,
      section_subjects: [],
      students: [
        { id: uuid(30), roll_number: "1-009", section_id: A, status: "active" },
        { id: uuid(31), roll_number: "1-004", section_id: A, status: "active" },
        { id: uuid(32), roll_number: "B7", section_id: B, status: "active" },
        { id: uuid(33), roll_number: "B8", section_id: B, status: "inactive" },
      ],
      admissions: [
        applicant(0, "Zara Khan", 6), applicant(1, "Omar Ali", 9),
        applicant(2, "Sana Mir", null), applicant(3, "Bilal Raza", 6),
      ],
      ...extra,
    },
    { other: ai.other, failWhen }
  );
  return { ...ai, db };
}

beforeEach(resetCalls);

test("ages count birthdays", () => {
  assert.equal(ageOn("2020-06-15", "2026-06-14"), 5);
  assert.equal(ageOn("2020-06-15", "2026-06-15"), 6);
  assert.equal(ageOn(null, "2026-06-15"), null);
  assert.equal(ageOn("2030-01-01", "2026-06-15"), null);
});

test("document names are reduced to a kind", () => {
  assert.equal(documentKind("Zara_Khan_birth_certificate.pdf"), "birth certificate");
  assert.equal(documentKind("scan0001.jpg"), "other document");
});

test("places run out, and roll numbers are never used twice", () => {
  const place = createPlacer(
    [
      { id: "a", name: "A", capacity: 3, students: 2, rollNumbers: ["1-009", "1-010"] },
      { id: "b", name: "B", capacity: 1, students: 0, rollNumbers: [] },
    ],
    ["1-009", "1-010", "1-011"]
  );
  assert.deepEqual([place(), place(), place()], [
    { section_id: "b", roll_number: "1-012" }, { section_id: "a", roll_number: "1-013" }, null,
  ]);
});

test("the first student of a school gets number 1", () => {
  const place = createPlacer([{ id: "a", name: "A", capacity: null, students: 0, rollNumbers: [] }], []);
  assert.deepEqual([place()?.roll_number, place()?.roll_number], ["1", "2"]);
});

test("a review saves nothing, and the app checks ages and places itself", async () => {
  const { db, requests } = school();
  const before = structuredClone(db.tables);
  const result = await reviewApplications(ADMIN, { rules: "Right age and a birth certificate" });
  assert.ok(result.ok, !result.ok ? result.error : "");
  assert.deepEqual(
    result.data.suggestions.map(({ name, decision, section_id, roll_number }) => [name, decision, section_id, roll_number]),
    [
      ["Zara Khan", "approve", B, "B9"],
      ["Omar Ali", "review", "", ""], // 9 is too old for this class.
      ["Sana Mir", "review", "", ""], // No date of birth.
      ["Bilal Raza", "reject", "", ""],
    ]
  );
  assert.match(result.data.suggestions[1].reason, /Age 9/);
  assert.deepEqual(db.tables.admissions, before.admissions);
  assert.deepEqual(db.tables.students, before.students);

  const sent = JSON.stringify(requests[0].body);
  for (const secret of ["Zara", "Khan", "female", "example.com", "0300", "Zara_Khan"]) {
    assert.ok(!sent.includes(secret), secret);
  }
  assert.match(sent, /birth certificate/);
});

test("someone the AI leaves out needs a human look", async () => {
  school(() => answer({ 1: "approve" }));
  const result = await reviewApplications(ADMIN, { rules: "All" });
  assert.ok(result.ok);
  assert.deepEqual(result.data.suggestions.map((row) => row.decision), ["approve", "review", "review", "review"]);
});

test("unfair rules are refused, by the app or by the AI", async () => {
  for (const rule of ["Only boys", "no Christians", "Approve if religion is Islam", "Reject disabled children"]) {
    assert.ok(unfairRule(rule), rule);
  }
  for (const rule of ["Age 5 to 7 with a birth certificate", "Needs a school report"]) {
    assert.equal(unfairRule(rule), null);
  }
  const { requests } = school();
  assert.ok(!(await reviewApplications(ADMIN, { rules: "Only girls" })).ok);
  assert.equal(requests.length, 0);

  school(() => answer({}, true));
  const refused = await reviewApplications(ADMIN, { rules: "Only children of our faith" });
  assert.ok(!refused.ok);
  assert.match(refused.error, /cannot be used/);
});

test("confirmed decisions do the same as the buttons, and are logged", async () => {
  const { db } = school();
  const result = await applyDecisions(ADMIN, [
    { decision: "approve", id: APPLICANTS[0], section_id: B, roll_number: "B9" },
    { decision: "approve", id: uuid(99), section_id: B, roll_number: "B10" },
    { decision: "reject", id: APPLICANTS[3], rejection_reason: "No report" },
  ]);
  assert.ok(result.ok);
  assert.deepEqual(result.data.outcomes.map((row) => row.ok), [true, false, true]);
  const added = db.tables.students.at(-1)!;
  assert.equal(added.full_name, "Zara Khan");
  assert.equal(added.father_name, "Khalid Khan");
  assert.equal(added.roll_number, "B9");
  assert.equal(db.tables.admissions[3].rejection_reason, "No report");
  assert.deepEqual(db.tables.ai_actions.map((row) => [row.source, row.status]), [
    ["admission_review", "done"], ["admission_review", "done"],
  ]);

  const again = await applyDecisions(ADMIN, [{ decision: "approve", id: APPLICANTS[0], section_id: B, roll_number: "B11" }]);
  assert.ok(again.ok);
  assert.equal(again.data.outcomes[0].ok, false);
  assert.equal(db.tables.students.length, 5);
});

test("decisions need a section, roll number or reason", async () => {
  const { db } = school();
  for (const bad of [
    [],
    [{ decision: "approve", id: APPLICANTS[0], section_id: "", roll_number: "1" }],
    [{ decision: "reject", id: APPLICANTS[0], rejection_reason: " " }],
    [{ decision: "delete", id: APPLICANTS[0] }],
  ]) {
    assert.ok(!(await applyDecisions(ADMIN, bad)).ok);
  }
  assert.equal(db.tables.students.length, 4);
  await assert.rejects(applyDecisions({ role: "teacher", userId: uuid(2) }, []));
});

test("two approvals at the same moment make one student", async () => {
  const { db } = school();
  const approve = () => approveAdmission(ADMIN, { id: APPLICANTS[0], section_id: A, roll_number: "1-010" });
  const results = await Promise.all([approve(), approve()]);
  assert.equal(results.filter((result) => result.ok).length, 1);
  assert.equal(db.tables.students.length, 5);
});

test("an application stays open when the student cannot be created", async () => {
  const { db } = school(undefined, {}, (r) =>
    r.method === "POST" && r.path.startsWith("/rest/v1/students") ? { message: "Email is taken." } : undefined
  );
  const result = await approveAdmission(ADMIN, { id: APPLICANTS[0], section_id: A, roll_number: "1-010" });
  assert.ok(!result.ok);
  assert.equal(db.tables.admissions[0].status, "pending");
});

test("ages and places are saved, and only what was given changes", async () => {
  const { db } = school();
  const save = (input: object) => saveAdmissionRules(ADMIN, { class_id: CLASS, ...input });
  assert.ok((await save({ min_age: 4, sections: [{ section_id: A, capacity: null }] })).ok);
  assert.deepEqual([db.tables.classes[0].min_age, db.tables.classes[0].max_age], [4, 7]);
  assert.deepEqual(db.tables.sections.map((row) => row.capacity), [null, 2]);
  assert.ok(!(await save({ min_age: 9, max_age: 5 })).ok);
  assert.ok(!(await save({ min_age: 5.5 })).ok);
});
