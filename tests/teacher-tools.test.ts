import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";

import { z } from "zod";

import { encryptKey } from "@/lib/ai/keys";
import { toolsFor } from "@/lib/ai/tools";
import { callTool } from "@/lib/ai/tools/call";
import { CHECKED_IDS } from "@/lib/ai/tools/teacher-reach";
import { confirmAction } from "@/lib/services/ai-actions";
import type { Actor } from "@/lib/services/core";
import { saveExamMarks } from "@/lib/services/exams";
import { saveTestMarks } from "@/lib/services/tests";
import { fakeAi } from "@/tests/fake-ai";
import { fakeSupabase, uuid } from "@/tests/fake-supabase";
import { resetCalls } from "./stand-ins.mjs";

process.env.AI_KEYS_SECRET = "test-secret-that-is-long-enough-32";

const ME: Actor = { role: "teacher", userId: uuid(1) };
const [MY_ID, OTHER_ID, MINE, THEIRS, MATHS, URDU] = [10, 11, 12, 13, 14, 15].map(uuid);
const [ALI, SARA, SECRET] = [20, 21, 22].map(uuid);
const [TEST, EXAM, PAPER, DOC] = [30, 31, 32, 33].map(uuid);
const [OTHER_TEST, OTHER_EXAM, OTHER_PAPER, OTHER_DOC] = [40, 41, 42, 43].map(uuid);

const section = (id: string, name: string) => ({ id, name, class_id: uuid(5), classes: { id: uuid(5), name: "Class 5" } });
const A = section(MINE, "A");
const B = section(THEIRS, "Hidden");
const student = (id: string, full_name: string, sections: typeof A) => ({ id, full_name, roll_number: "1", status: "active", section_id: sections.id, sections });
const question = { type: "short", text: "Why?", options: [], correct: null, answer: "Because.", marks: 2 };
const owned = (id: string, teacher_id: string, title: string, sections: typeof A) => ({
  id, teacher_id, title, section_id: sections.id, sections, subject_id: MATHS, subjects: { name: "Maths" }, total_marks: 20, test_id: null, questions: [question],
});
const document = (id: string, created_by: string, title: string, extra = {}) => ({ id, created_by, title, audience: "teacher", status: "ready", deleted_at: null, ...extra });
const written = { title: "Fractions", questions: [{ type: "mcq", text: "1/2 of 4?", options: ["1", "2", "3", "4"], correct_option: 2, answer: "Half of 4 is 2." }] };

function school(changes: Record<string, Record<string, unknown>[]> = {}) {
  const ai = fakeAi(() => ({ text: JSON.stringify(written) }));
  const db = fakeSupabase({
    ai_settings: [{ id: uuid(6), enabled: true, provider: "claude", model_level: "medium" }],
    ai_provider_keys: [{ provider: "claude", encrypted_key: encryptKey("claude", "sk-test-1234567890") }],
    profiles: [{ id: ME.userId, full_name: "Hina Shah", phone: "0311" }],
    teachers: [{ id: MY_ID, profile_id: ME.userId }, { id: OTHER_ID, profile_id: uuid(2) }],
    sections: [A, B],
    subjects: [{ id: MATHS, name: "Maths", code: "MTH" }, { id: URDU, name: "Urdu", code: "URD" }],
    teacher_sections: [{ id: uuid(50), teacher_id: MY_ID, section_id: MINE, sections: A }],
    teacher_subjects: [{ id: uuid(51), teacher_id: MY_ID, section_id: MINE, subject_id: MATHS, subjects: { name: "Maths" }, sections: A }],
    section_head_teachers: [
      { id: uuid(52), teacher_id: MY_ID, section_id: MINE, type: "permanent", expires_at: null, sections: A },
      { id: uuid(53), teacher_id: OTHER_ID, section_id: THEIRS, type: "permanent", expires_at: null, sections: B },
    ],
    students: [student(ALI, "Ali Khan", A), student(SARA, "Sara Noor", A), student(SECRET, "Secret Student", B)],
    tests: [owned(TEST, MY_ID, "Fractions", A), owned(OTHER_TEST, OTHER_ID, "Secret test", B)],
    exams: [owned(EXAM, MY_ID, "Midterm", A), owned(OTHER_EXAM, OTHER_ID, "Secret exam", B)],
    generated_papers: [owned(PAPER, MY_ID, "Sums", A), owned(OTHER_PAPER, OTHER_ID, "Secret paper", B)],
    school_documents: [
      document(DOC, ME.userId, "Maths book"), document(OTHER_DOC, uuid(2), "Secret book"),
      document(uuid(44), ME.userId, "Secret staff rules", { audience: "admin" }),
    ],
    document_pieces: [
      { id: 1, document_id: DOC, position: 1, content: "A half is 1/2." }, { id: 2, document_id: DOC, position: 0, content: "Fractions" },
      { id: 3, document_id: OTHER_DOC, position: 0, content: "Secret text" },
    ],
    teacher_attendance: [
      { id: uuid(60), teacher_id: MY_ID, date: "2026-12-01", status: "present" }, { id: uuid(61), teacher_id: MY_ID, date: "2026-12-02", status: "leave" },
      { id: uuid(62), teacher_id: OTHER_ID, date: "2026-12-02", status: "absent" },
    ],
    student_attendance: [
      { id: uuid(63), section_id: MINE, student_id: ALI, students: { full_name: "Ali Khan" }, date: "2026-12-01", status: "absent" },
      { id: uuid(64), section_id: THEIRS, student_id: SECRET, students: { full_name: "Secret Student" }, date: "2026-12-01", status: "absent" },
    ],
    ...changes,
  }, { other: ai.other });
  return { ...ai, db };
}
const use = (name: string, input: object) => callTool(ME, name, input, { source: "teacher_chat" });

beforeEach(resetCalls);

const mix = { mcq: { count: 1, marks: 2 }, short: { count: 0, marks: 1 }, long: { count: 0, marks: 1 } };
const paper = { section_id: MINE, subject_id: MATHS, source: "topic", topic: "Fractions", difficulty: "easy", mix };
const day = { date: "2026-12-21" };
const mark = { student_id: ALI, obtained_marks: 9 };
const examMark = { ...mark, subject_id: MATHS, total_marks: 10 };

/** For each tool what works, and what belongs to somebody else. */
const CHANGES: Record<string, [good: object, ...foreign: object[]]> = {
  create_test: [{ title: "Quiz", section_id: MINE, subject_id: MATHS, total_marks: 10 }, { title: "Quiz", section_id: THEIRS, subject_id: MATHS, total_marks: 10 }, { title: "Quiz", section_id: MINE, subject_id: URDU, total_marks: 10 }],
  update_test: [{ test_id: TEST, title: "New" }, { test_id: OTHER_TEST, title: "New" }],
  save_test_marks: [{ test_id: TEST, entries: [mark] }, { test_id: OTHER_TEST, entries: [mark] }, { test_id: TEST, entries: [{ ...mark, student_id: SECRET }] }],
  create_paper: [paper, { ...paper, section_id: THEIRS }, { ...paper, subject_id: URDU }, { ...paper, source: "document", document_id: OTHER_DOC }, { ...paper, source: "document", document_id: uuid(44) }],
  update_paper: [{ paper_id: PAPER, title: "New", questions: [question] }, { paper_id: OTHER_PAPER, title: "New", questions: [question] }],
  save_paper_as_test: [{ paper_id: PAPER }, { paper_id: OTHER_PAPER }],
  delete_paper: [{ paper_id: PAPER }, { paper_id: OTHER_PAPER }],
  create_exam: [{ title: "Final", section_id: MINE }, { title: "Final", section_id: THEIRS }],
  save_exam_marks: [{ exam_id: EXAM, entries: [examMark] }, { exam_id: OTHER_EXAM, entries: [examMark] }, { exam_id: EXAM, entries: [{ ...examMark, student_id: SECRET }] }, { exam_id: EXAM, entries: [{ ...examMark, subject_id: URDU }] }],
  mark_student_attendance: [{ ...day, section_id: MINE, everyone: "present" }, { ...day, section_id: THEIRS, everyone: "present" }, { ...day, section_id: MINE, entries: [{ student_id: SECRET, status: "absent" }] }],
  update_my_profile: [{ phone: "0333" }],
};

test("no preview is made from somebody else's data, for any tool", async () => {
  const changes = toolsFor("teacher").filter((tool) => tool.kind === "change");
  assert.deepEqual(changes.map(({ name }) => name).sort(), Object.keys(CHANGES).sort());
  for (const [name, [good, ...foreign]] of Object.entries(CHANGES)) {
    const { db } = school();
    const fine = await use(name, good);
    assert.ok(fine.ok, `${name}: ${!fine.ok && fine.error}`);
    for (const input of foreign) {
      const refused = await use(name, input);
      assert.ok(!refused.ok, `${name} ${JSON.stringify(input)}`);
      assert.doesNotMatch(refused.error, /secret|hidden/i);
    }
    assert.equal(db.tables.ai_actions.length, 1, name);
  }
});

test("every id a teacher's tool takes is one that is checked", () => {
  for (const tool of toolsFor("teacher")) {
    const schema = JSON.stringify(z.toJSONSchema(tool.input, { io: "input", unrepresentable: "any" }));
    for (const [, id] of schema.matchAll(/"(id|\w+_ids?)":/g)) assert.ok(CHECKED_IDS.includes(id), `${tool.name}: ${id}`);
  }
});

test("lookups show only the teacher's own data", async () => {
  school();
  for (const [name, input, shows] of [
    ["get_my_classes", {}, /Class 5 A/], ["find_my_students", {}, /Ali Khan/], ["list_my_papers", {}, /Sums/], ["list_my_tests", {}, /Midterm/],
    ["get_my_attendance", {}, /"present":1,"absent":0,"leave":1/], ["get_section_attendance", { section_id: MINE }, /Ali Khan.*2026-12-01: absent/],
    ["list_my_documents", {}, /Maths book/],
  ] as const) {
    const answer = JSON.stringify(await use(name, input));
    assert.match(answer, shows);
    assert.doesNotMatch(answer, /secret/i);
  }
  for (const [name, input] of [
    ["get_section_attendance", { section_id: THEIRS }], ["get_my_paper", { paper_id: OTHER_PAPER }], ["get_my_marks", { test_id: OTHER_TEST }],
    ["get_weak_topics", { section_id: THEIRS, subject_id: MATHS }],
  ] as const) {
    const answer = await use(name, input);
    assert.ok(!answer.ok, name);
    assert.doesNotMatch(answer.error, /secret/i);
  }
});

test("only the head teacher gets a preview of attendance", async () => {
  const { db } = school({ section_head_teachers: [] });
  const answer = await use("mark_student_attendance", { ...day, section_id: MINE, everyone: "present" });
  assert.match(!answer.ok ? answer.error : "", /Only the head teacher/);
  assert.equal(db.tables.ai_actions, undefined);
});

test("the screens refuse marks for a student of another section too", async () => {
  const { db } = school();
  for (const result of [
    await saveTestMarks(ME, { test_id: TEST, entries: [{ ...mark, student_id: SECRET }] }),
    await saveExamMarks(ME, { exam_id: EXAM, entries: [{ ...examMark, student_id: SECRET }] }),
  ]) assert.match(!result.ok ? result.error : "", /not in this section/);
  assert.ok((await saveTestMarks(ME, { test_id: TEST, entries: [mark] })).ok);
  assert.equal(db.tables.test_marks.length, 1);
});

test("a paper is written only after Confirm, also from an own document", async () => {
  const { db, requests } = school();
  const input = { ...paper, source: "document", document_id: DOC, topic: "" };
  const asked = await use("create_paper", input);
  assert.ok(asked.ok, !asked.ok ? asked.error : "");
  const [action] = db.tables.ai_actions;
  const { details } = action.preview as { details: { label: string; value: string }[] };
  assert.deepEqual(
    Object.fromEntries(details.map(({ label, value }) => [label, value])),
    { Section: "Class 5 A", Subject: "Maths (MTH)", Document: "Maths book", Topic: "(empty)", Difficulty: "easy", "Multiple choice": "1 × 2 marks", "Total marks": "2" }
  );
  assert.equal(requests.length, 0);

  const result = await confirmAction(ME, { id: action.id });
  assert.ok(result.ok && /under Papers/.test(result.message));
  assert.match(JSON.stringify(requests[0].body), /Fractions\\\\nA half is 1\/2\.|Fractions\\nA half is 1\/2\./);
  const made = db.tables.generated_papers.at(-1)!;
  assert.deepEqual([made.teacher_id, made.title, made.total_marks, made.source_path], [MY_ID, "Fractions", 2, null]);

  // The document and its source belong together.
  for (const wrong of [{ ...paper, source: "document" }, { ...paper, document_id: DOC }, { ...paper, mix: { ...mix, mcq: { count: 0, marks: 1 } } }]) {
    assert.equal((await use("create_paper", wrong)).ok, false);
  }
  db.tables.school_documents[0].status = "reading";
  assert.ok((await use("create_paper", input)).ok);
  const early = await confirmAction(ME, { id: db.tables.ai_actions.at(-1)!.id });
  assert.match(!early.ok ? early.error : "", /not ready yet/);
});
