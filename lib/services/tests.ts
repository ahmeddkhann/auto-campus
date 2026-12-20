import "server-only";

import { getTestForTeacher } from "@/lib/dal/tests";
import { done, fail, invalid, type Actor } from "@/lib/services/core";
import {
  NO_TEACHER,
  assignmentProblem,
  studentsProblem,
  teacherIdOf,
} from "@/lib/services/teacher";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import {
  bulkTestMarksSchema,
  createTestSchema,
  updateTestSchema,
} from "@/validations/test";
import { plainError } from "@/lib/utils/plain-messages";

export async function createTest(actor: Actor, input: unknown) {
  const teacherId = await teacherIdOf(actor);
  if (!teacherId) return fail(NO_TEACHER);

  const parsed = createTestSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "Invalid test data.");

  const { title, section_id, subject_id, total_marks, test_date, topic } =
    parsed.data;
  const problem = await assignmentProblem(teacherId, section_id, subject_id);
  if (problem) return fail(problem);

  const { data, error } = await createSupabaseAdmin()
    .from("tests")
    .insert({
      title,
      section_id,
      subject_id,
      teacher_id: teacherId,
      total_marks,
      test_date,
      topic: topic || null,
    })
    .select("id")
    .single();
  if (error) return fail(plainError(error));

  return done("Test created.", ["/teacher/tests", "/teacher"], { id: data.id });
}

export async function updateTest(
  actor: Actor,
  input: { test_id: string; title: unknown; total_marks: unknown; test_date: unknown; topic?: unknown }
) {
  const teacherId = await teacherIdOf(actor);
  if (!teacherId) return fail(NO_TEACHER);

  const existing = await getTestForTeacher(input.test_id, teacherId);
  if (!existing) return fail("Test not found.");

  const parsed = updateTestSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "Invalid test data.");

  const { error } = await createSupabaseAdmin()
    .from("tests")
    .update({
      title: parsed.data.title,
      total_marks: parsed.data.total_marks,
      test_date: parsed.data.test_date,
      ...(parsed.data.topic !== undefined && { topic: parsed.data.topic || null }),
    })
    .eq("id", input.test_id)
    .eq("teacher_id", teacherId);
  if (error) return fail(plainError(error));

  return done("Test updated.", [
    "/teacher/tests",
    `/teacher/tests/${input.test_id}`,
  ]);
}

export async function saveTestMarks(
  actor: Actor,
  input: { test_id: string; entries: unknown }
) {
  const teacherId = await teacherIdOf(actor);
  if (!teacherId) return fail(NO_TEACHER);

  const testId = input.test_id;
  const test = await getTestForTeacher(testId, teacherId);
  if (!test) return fail("Test not found.");

  const parsed = bulkTestMarksSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "Invalid marks data.");

  const total = Number(test.total_marks);
  if (parsed.data.entries.some((entry) => entry.obtained_marks > total)) {
    return fail(`Obtained marks cannot exceed total marks (${total}).`);
  }
  const problem = await studentsProblem(
    test.section_id,
    parsed.data.entries.map((entry) => entry.student_id)
  );
  if (problem) return fail(problem);

  const admin = createSupabaseAdmin();
  for (const entry of parsed.data.entries) {
    const { data: existing } = await admin
      .from("test_marks")
      .select("id")
      .eq("test_id", testId)
      .eq("student_id", entry.student_id)
      .maybeSingle();

    const marks = {
      obtained_marks: entry.obtained_marks,
      remarks: entry.remarks || null,
    };
    const { error } = existing
      ? await admin.from("test_marks").update(marks).eq("id", existing.id)
      : await admin
          .from("test_marks")
          .insert({ test_id: testId, student_id: entry.student_id, ...marks });
    if (error) return fail(plainError(error));
  }

  return done("Marks saved.", [`/teacher/tests/${testId}`, "/teacher/tests"]);
}
