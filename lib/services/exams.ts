import "server-only";

import { getExamForTeacher } from "@/lib/dal/exams";
import { assertTeacherTeachesSubject } from "@/lib/dal/teacher-panel";
import { done, fail, invalid, type Actor } from "@/lib/services/core";
import {
  NO_TEACHER,
  assignmentProblem,
  studentsProblem,
  teacherIdOf,
} from "@/lib/services/teacher";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { bulkExamMarksSchema, createExamSchema } from "@/validations/exam";
import { plainError } from "@/lib/utils/plain-messages";

export async function createExam(actor: Actor, input: unknown) {
  const teacherId = await teacherIdOf(actor);
  if (!teacherId) return fail(NO_TEACHER);

  const parsed = createExamSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "Invalid exam data.");

  const problem = await assignmentProblem(teacherId, parsed.data.section_id);
  if (problem) return fail(problem);

  const { data, error } = await createSupabaseAdmin()
    .from("exams")
    .insert({
      title: parsed.data.title,
      section_id: parsed.data.section_id,
      teacher_id: teacherId,
      academic_year: parsed.data.academic_year,
    })
    .select("id")
    .single();
  if (error) return fail(plainError(error));

  return done("Exam created.", ["/teacher/exams", "/teacher"], { id: data.id });
}

export async function saveExamMarks(
  actor: Actor,
  input: { exam_id: string; entries: unknown }
) {
  const teacherId = await teacherIdOf(actor);
  if (!teacherId) return fail(NO_TEACHER);

  const examId = input.exam_id;
  const exam = await getExamForTeacher(examId, teacherId);
  if (!exam) return fail("Exam not found.");

  const parsed = bulkExamMarksSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "Invalid marks data.");

  for (const entry of parsed.data.entries) {
    if (entry.obtained_marks > entry.total_marks) {
      return fail("A student's marks cannot be higher than the total marks.");
    }
    try {
      await assertTeacherTeachesSubject(
        teacherId,
        exam.section_id,
        entry.subject_id
      );
    } catch (error) {
      return fail(
        error instanceof Error
          ? error.message
          : "You cannot enter marks for that subject."
      );
    }
  }
  const problem = await studentsProblem(
    exam.section_id,
    parsed.data.entries.map((entry) => entry.student_id)
  );
  if (problem) return fail(problem);

  const admin = createSupabaseAdmin();
  for (const entry of parsed.data.entries) {
    const { data: existing } = await admin
      .from("exam_marks")
      .select("id")
      .eq("exam_id", examId)
      .eq("student_id", entry.student_id)
      .eq("subject_id", entry.subject_id)
      .maybeSingle();

    const marks = {
      total_marks: entry.total_marks,
      obtained_marks: entry.obtained_marks,
    };
    const { error } = existing
      ? await admin.from("exam_marks").update(marks).eq("id", existing.id)
      : await admin.from("exam_marks").insert({
          exam_id: examId,
          student_id: entry.student_id,
          subject_id: entry.subject_id,
          ...marks,
        });
    if (error) return fail(plainError(error));
  }

  return done("Exam marks saved.", [
    `/teacher/exams/${examId}`,
    "/teacher/exams",
  ]);
}
