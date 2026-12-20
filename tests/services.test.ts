import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { beforeEach, test } from "node:test";

import * as admins from "@/lib/services/admins";
import * as admissions from "@/lib/services/admissions";
import * as aiActions from "@/lib/services/ai-actions";
import * as aiSettings from "@/lib/services/ai-settings";
import * as attendance from "@/lib/services/attendance";
import * as classes from "@/lib/services/classes";
import type { Actor } from "@/lib/services/core";
import * as exams from "@/lib/services/exams";
import * as fees from "@/lib/services/fees";
import * as fines from "@/lib/services/fines";
import * as maintenance from "@/lib/services/maintenance";
import * as profile from "@/lib/services/profile";
import * as salaries from "@/lib/services/salaries";
import * as scholarships from "@/lib/services/scholarships";
import * as sections from "@/lib/services/sections";
import * as staff from "@/lib/services/staff";
import * as students from "@/lib/services/students";
import * as subjects from "@/lib/services/subjects";
import * as teachers from "@/lib/services/teachers";
import * as tests from "@/lib/services/tests";
import * as vehicles from "@/lib/services/vehicles";
import * as website from "@/lib/services/website";

import { fakeSupabase, uuid } from "@/tests/fake-supabase";
import { calls, resetCalls } from "./stand-ins.mjs";

const ADMIN: Actor = { role: "admin", userId: uuid(1) };
const TEACHER: Actor = { role: "teacher", userId: uuid(2) };
const [TEACHER_ID, CLASS, OTHER_CLASS, SECTION, OTHER_SECTION] = [10, 11, 12, 13, 14].map(uuid);
const [SUBJECT, OTHER_SUBJECT, STUDENT, STUDENT_2, BUS] = [15, 16, 17, 18, 19].map(uuid);
const ROW = uuid(50);

const ADMIN_SERVICES = {
  admins, aiSettings, classes, fees, fines, maintenance, salaries, scholarships,
  sections, staff, students, subjects, teachers, vehicles, website,
};

/** A teacher who teaches SUBJECT in SECTION and is its head. */
const teaching = () => ({
  teachers: [{ id: TEACHER_ID, profile_id: TEACHER.userId }],
  teacher_sections: [{ id: uuid(20), teacher_id: TEACHER_ID, section_id: SECTION }],
  teacher_subjects: [
    { id: uuid(21), teacher_id: TEACHER_ID, section_id: SECTION, subject_id: SUBJECT },
  ],
  section_head_teachers: [
    { id: uuid(22), teacher_id: TEACHER_ID, section_id: SECTION, type: "permanent", expires_at: null },
  ],
  students: [
    { id: STUDENT, section_id: SECTION },
    { id: STUDENT_2, section_id: OTHER_SECTION },
  ],
});

beforeEach(resetCalls);

// The rules every service follows ------------------------------------------------

test("a teacher cannot use any admin service, and nothing reaches the database", async () => {
  const db = fakeSupabase();
  const { startAdmissionUpload, submitAdmission, ...admissionReview } = admissions;
  assert.ok(startAdmissionUpload);
  assert.ok(submitAdmission);
  const { confirmAction, cancelAction } = aiActions;
  const all = { ...ADMIN_SERVICES, admissionReview, aiActions: { confirmAction, cancelAction } };
  let checked = 0;
  for (const [area, module] of Object.entries(all)) {
    for (const [name, service] of Object.entries(module)) {
      await assert.rejects(
        (service as (actor: Actor, input: object) => Promise<unknown>)(TEACHER, { id: ROW }),
        { name: "ForbiddenError" },
        `${area}.${name}`
      );
      checked += 1;
    }
  }
  await assert.rejects(attendance.saveTeacherAttendance(TEACHER, {}), { name: "ForbiddenError" });
  assert.ok(checked > 35, `${checked} services checked`);
  assert.equal(db.requests.length, 0);
});

test("an admin cannot use the teacher services", async () => {
  const db = fakeSupabase(teaching());
  for (const service of [
    ...Object.values(tests),
    ...Object.values(exams),
    attendance.saveStudentAttendance,
  ]) {
    await assert.rejects(
      (service as (actor: Actor, input: object) => Promise<unknown>)(ADMIN, {}),
      { name: "ForbiddenError" },
      service.name
    );
  }
  assert.equal(db.requests.length, 0);
});

test("form handlers leave the work to the services", () => {
  const folder = new URL("../actions/", import.meta.url);
  for (const file of readdirSync(folder)) {
    // Signing in, of staff and of parents, is not work for a tool to share.
    if (file === "auth.ts" || file === "parent-chat.ts") continue;
    const code = readFileSync(new URL(file, folder), "utf8");
    assert.doesNotMatch(code, /supabase/i, file);
    assert.match(code, /@\/lib\/services\//, file);
  }
});

test("bad input and database errors come back as messages", async () => {
  let db = fakeSupabase();
  for (const service of [students.createStudent, fees.recordFeePayment, vehicles.createVehicle]) {
    assert.equal((await service(ADMIN, {})).ok, false);
  }
  for (const service of [students.deleteStudent, fines.markFinePaid, classes.deleteSection]) {
    assert.equal((await service(ADMIN, { id: null })).ok, false);
  }
  assert.equal(db.requests.length, 0);

  db = fakeSupabase({}, { failWhen: () => ({ message: "no connection" }) });
  const result = await maintenance.deleteMaintenanceCost(ADMIN, { id: ROW });
  assert.match(result.ok ? "" : result.error, /^This could not be saved/);
});

// People ---------------------------------------------------------------------------

const newStudent = {
  full_name: "Ali Khan", email: "ALI@Example.com", roll_number: "12",
  section_id: SECTION, vehicle_id: BUS,
};

test("a new student gets the section's subjects and an email", async () => {
  const db = fakeSupabase({
    section_subjects: [
      { id: uuid(30), section_id: SECTION, subject_id: SUBJECT },
      { id: uuid(31), section_id: OTHER_SECTION, subject_id: OTHER_SUBJECT },
    ],
  });
  const result = await students.createStudent(ADMIN, newStudent);
  assert.ok(result.ok);

  const [student] = db.tables.students;
  assert.equal(student.id, result.data.id);
  assert.equal(student.email, "ali@example.com");
  assert.equal(student.uses_transport, true);
  assert.equal(student.father_name, null);
  assert.deepEqual(db.tables.student_subjects.map((row) => row.subject_id), [SUBJECT]);
  assert.deepEqual(calls.mails.map((mail: { to: string }) => mail.to), ["ali@example.com"]);
});

const newTeacher = {
  full_name: "Sara Malik", email: "Sara@Example.com", password: "secret1", employee_id: "E-1",
};

test("a teacher account is removed again when it cannot be finished", async () => {
  const db = fakeSupabase(
    { teachers: [{ employee_id: "E-1" }] },
    { unique: { teachers: ["employee_id"] } }
  );
  const result = await teachers.createTeacher(ADMIN, newTeacher);
  assert.equal(result.ok, false);
  assert.ok(db.requests.some((r) => r.method === "DELETE" && r.path.startsWith("/auth/")));
  assert.equal(calls.mails.length, 0);
});

test("a refused delete changes nothing else", async () => {
  const refuse = () => {
    throw Object.assign(new Error("violates foreign key constraint"), { code: "23503" });
  };
  const db = fakeSupabase({}, { rpc: { delete_teacher: refuse, delete_student: refuse } });
  for (const service of [teachers.deleteTeacher, students.deleteStudent]) {
    const result = await service(ADMIN, { id: ROW });
    assert.match(result.ok ? "" : result.error, /other records are connected to it/);
  }
  // Only the two database functions were called: no separate deletes, no login.
  assert.deepEqual(db.requests.map((r) => r.path), [
    "/rest/v1/rpc/delete_teacher", "/rest/v1/rpc/delete_student",
  ]);
});

test("a deleted teacher loses the login too", async () => {
  const db = fakeSupabase({}, { rpc: { delete_teacher: () => TEACHER.userId } });
  assert.ok((await teachers.deleteTeacher(ADMIN, { id: ROW })).ok);
  assert.deepEqual(db.requests.at(-1)?.method, "DELETE");
  assert.ok(db.requests.at(-1)?.path.endsWith(`/admin/users/${TEACHER.userId}`));

  const none = fakeSupabase({}, { rpc: { delete_teacher: () => null } });
  assert.equal((await teachers.deleteTeacher(ADMIN, { id: ROW })).ok, false);
  assert.equal(none.requests.length, 1);
});

test("people change only their own profile", async () => {
  const db = fakeSupabase({
    profiles: [{ id: TEACHER.userId, full_name: "Old" }, { id: ADMIN.userId, full_name: "Admin" }],
  });
  const result = await profile.updateOwnProfile(TEACHER, {
    full_name: "New Name", id: ADMIN.userId, role: "admin",
  });
  assert.ok(result.ok);
  assert.deepEqual(result.changed, ["/teacher/profile", { layout: "/teacher" }]);
  assert.deepEqual(db.tables.profiles.map((row) => row.full_name), ["New Name", "Admin"]);
  assert.equal(db.tables.profiles[0].role, undefined);
});

// Classes ----------------------------------------------------------------------------

test("a teacher can be head of one section only", async () => {
  const seed = teaching();
  seed.teacher_sections.push({ id: uuid(23), teacher_id: TEACHER_ID, section_id: OTHER_SECTION });
  const db = fakeSupabase(seed);
  const other = { section_id: OTHER_SECTION, teacher_id: TEACHER_ID };
  assert.equal((await sections.appointPermanentHeadTeacher(ADMIN, other)).ok, false);
  assert.equal(
    (await sections.appointTemporaryHeadTeacher(ADMIN, { ...other, duration: "3d" })).ok,
    false
  );
  assert.equal(db.tables.section_head_teachers.length, 1);
});

test("removing a subject from a section removes it from teachers and students", async () => {
  const db = fakeSupabase({
    ...teaching(),
    section_subjects: [{ id: uuid(30), section_id: SECTION, subject_id: SUBJECT }],
    student_subjects: [{ id: uuid(32), student_id: STUDENT, subject_id: SUBJECT }],
  });
  const result = await sections.updateSectionSubjects(ADMIN, {
    section_id: SECTION, subject_ids: [OTHER_SUBJECT],
  });
  assert.ok(result.ok);
  assert.deepEqual(db.tables.teacher_subjects, []);
  assert.deepEqual(db.tables.student_subjects.map((row) => row.subject_id), [OTHER_SUBJECT]);
});

test("subjects given by hand stay until the student changes section", async () => {
  const db = fakeSupabase({
    section_subjects: [
      { id: uuid(30), section_id: SECTION, subject_id: SUBJECT },
      { id: uuid(31), section_id: OTHER_SECTION, subject_id: SUBJECT },
    ],
    students: [{ id: STUDENT, section_id: SECTION }, { id: STUDENT_2, section_id: SECTION }],
    student_subjects: [{ id: uuid(32), student_id: STUDENT, subject_id: SUBJECT }],
  });
  const has = (id: string) =>
    db.tables.student_subjects.filter((row) => row.student_id === id).map((row) => row.subject_id).sort();
  const give = (change: string, subject_ids: string[], student_ids = [STUDENT, STUDENT_2, STUDENT]) =>
    students.changeSubjectsOfStudents(ADMIN, { student_ids, subject_ids, change });

  // Twice: nobody gets a subject two times.
  for (let n = 0; n < 2; n += 1) assert.ok((await give("give", [SUBJECT, OTHER_SUBJECT])).ok);
  assert.deepEqual([has(STUDENT), has(STUDENT_2)], Array(2).fill([SUBJECT, OTHER_SUBJECT].sort()));
  assert.ok((await give("take", [SUBJECT], [STUDENT_2])).ok);
  assert.deepEqual(has(STUDENT_2), [OTHER_SUBJECT]);
  for (const bad of [give("give", []), give("give", [SUBJECT], []), give("drop", [SUBJECT])]) {
    assert.equal((await bad).ok, false);
  }

  // Editing the student, or saving the section, leaves them alone.
  assert.ok((await students.updateStudent(ADMIN, { ...newStudent, id: STUDENT })).ok);
  assert.ok((await sections.updateSectionSubjects(ADMIN, { section_id: SECTION, subject_ids: [SUBJECT] })).ok);
  assert.deepEqual(has(STUDENT), [SUBJECT, OTHER_SUBJECT].sort());
  assert.deepEqual(has(STUDENT_2), [OTHER_SUBJECT]);

  assert.ok((await students.updateStudent(ADMIN, { ...newStudent, id: STUDENT, section_id: OTHER_SECTION })).ok);
  assert.deepEqual(has(STUDENT), [SUBJECT]);
});

// Money --------------------------------------------------------------------------------

test("fees: scholarship off tuition only, and a second run adds nothing", async () => {
  const db = fakeSupabase(
    {
      fee_structures: [
        { id: uuid(40), class_id: CLASS, academic_year: "2025-26", fee_type: "tuition", amount: "3000" },
        { id: uuid(41), class_id: OTHER_CLASS, academic_year: "2025-26", fee_type: "tuition", amount: "9000" },
      ],
      students: [
        {
          id: STUDENT, status: "active", vehicle_id: BUS,
          sections: { class_id: CLASS }, vehicles: { monthly_fee: 500, is_active: true },
        },
        { id: STUDENT_2, status: "inactive", sections: { class_id: CLASS } },
      ],
      student_scholarships: [
        { student_id: STUDENT, academic_year: "2025-26", is_active: true, scholarship_percent: 25 },
      ],
    },
    { unique: { student_fees: ["student_id", "fee_structure_id", "vehicle_id", "month", "year"] } }
  );
  const input = { academic_year: "2025-26", month: 3, year: 2026, due_date: "2026-03-10" };

  const first = await fees.generateStudentFees(ADMIN, input);
  assert.deepEqual(first.ok && first.data, { created: 2, skipped: 0 });
  assert.deepEqual(db.tables.student_fees.map((fee) => fee.net_amount), [2250, 500]);

  const second = await fees.generateStudentFees(ADMIN, input);
  assert.deepEqual(second.ok && second.data, { created: 0, skipped: 2 });
});

test("a fee payment sets the status from everything paid so far", async () => {
  for (const [amount, status] of [[100, "partial"], [600, "paid"]] as const) {
    const db = fakeSupabase({
      student_fees: [{ id: ROW, net_amount: 1000, fee_payments: [{ amount_paid: 400 }] }],
    });
    const result = await fees.recordFeePayment(ADMIN, {
      student_fee_id: ROW, amount_paid: amount, payment_date: "2026-03-01",
    });
    assert.ok(result.ok);
    assert.equal(db.tables.student_fees[0].status, status);
    assert.equal(db.tables.fee_payments[0].received_by, ADMIN.userId);
  }
});

test("nobody is paid twice for the same month", async () => {
  const db = fakeSupabase(
    {},
    { unique: { salary_payments: ["employee_type", "employee_id", "month", "year"] } }
  );
  const entry = { employee_type: "teacher", employee_id: TEACHER_ID, base_salary: 100, bonus: 20 };
  const result = await salaries.processMonthlySalaries(ADMIN, {
    month: 1, year: 2026, entries: [entry, entry],
  });
  assert.deepEqual(result.ok && result.data, { created: 1, skipped: 1 });
  assert.equal(db.tables.salary_payments[0].total_amount, 120);
});

test("one active scholarship per student and year", async () => {
  const db = fakeSupabase();
  const input = { student_id: STUDENT, scholarship_percent: 10, academic_year: "2025-26" };
  assert.ok((await scholarships.grantScholarship(ADMIN, input)).ok);
  assert.equal((await scholarships.grantScholarship(ADMIN, input)).ok, false);
  assert.equal(db.tables.student_scholarships.length, 1);
});

// Teaching -------------------------------------------------------------------------------

test("teachers reach only their own sections, subjects and tests", async () => {
  const db = fakeSupabase({
    ...teaching(),
    tests: [{ id: ROW, teacher_id: uuid(99), total_marks: 10 }],
    exams: [{ id: ROW, teacher_id: uuid(99), section_id: SECTION }],
  });
  const quiz = { title: "Quiz", total_marks: 20, section_id: SECTION, subject_id: SUBJECT };
  assert.ok((await tests.createTest(TEACHER, quiz)).ok);

  const refused = await Promise.all([
    tests.createTest(TEACHER, { ...quiz, subject_id: OTHER_SUBJECT }),
    tests.createTest(TEACHER, { ...quiz, section_id: OTHER_SECTION }),
    tests.updateTest(TEACHER, { test_id: ROW, title: "Mine", total_marks: 5, test_date: "" }),
    tests.saveTestMarks(TEACHER, { test_id: ROW, entries: [] }),
    exams.createExam(TEACHER, { title: "Mid", section_id: OTHER_SECTION }),
    exams.saveExamMarks(TEACHER, { exam_id: ROW, entries: [] }),
  ]);
  assert.ok(refused.every((result) => !result.ok));
  assert.equal(db.tables.tests.length, 2);
  assert.equal(db.tables.tests[0].title, undefined);
});

test("marks above the total are refused before anything is saved", async () => {
  const db = fakeSupabase({
    ...teaching(),
    tests: [{ id: ROW, teacher_id: TEACHER_ID, total_marks: 10 }],
  });
  const result = await tests.saveTestMarks(TEACHER, {
    test_id: ROW,
    entries: [
      { student_id: STUDENT, obtained_marks: 5 },
      { student_id: STUDENT_2, obtained_marks: 11 },
    ],
  });
  assert.equal(result.ok, false);
  assert.ok(!db.tables.test_marks?.length);
});

test("attendance: own section only, and saving again updates the same row", async () => {
  const db = fakeSupabase(teaching());
  const mark = (student_id: string, status: string, section_id = SECTION) =>
    attendance.saveStudentAttendance(TEACHER, {
      date: "2026-01-05", section_id, entries: [{ student_id, status }],
    });
  assert.ok((await mark(STUDENT, "present")).ok);
  assert.ok((await mark(STUDENT, "absent")).ok);
  assert.equal((await mark(STUDENT_2, "present")).ok, false);
  assert.equal((await mark(STUDENT_2, "present", OTHER_SECTION)).ok, false);
  assert.deepEqual(db.tables.student_attendance.map((row) => row.status), ["absent"]);
});

// Admissions -----------------------------------------------------------------------------

test("an application is approved once, into the class applied for", async () => {
  const db = fakeSupabase({
    admissions: [{ id: ROW, student_name: "Hina", class_id: CLASS, status: "pending" }],
    sections: [{ id: SECTION, class_id: CLASS }, { id: OTHER_SECTION, class_id: OTHER_CLASS }],
  });
  const approve = (section_id: string) =>
    admissions.approveAdmission(ADMIN, { id: ROW, section_id, roll_number: "7" });

  assert.equal((await approve(OTHER_SECTION)).ok, false);
  const result = await approve(SECTION);
  assert.ok(result.ok);
  assert.equal(result.data.studentId, db.tables.students[0].id);
  assert.equal(db.tables.admissions[0].reviewed_by, ADMIN.userId);

  assert.equal((await approve(SECTION)).ok, false);
  assert.equal(db.tables.students.length, 1);
});
