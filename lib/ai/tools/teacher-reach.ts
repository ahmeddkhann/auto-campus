import "server-only";

import { getOwnDocument } from "@/lib/dal/documents";
import { getExamForTeacher } from "@/lib/dal/exams";
import { getPaper } from "@/lib/dal/papers";
import { isActiveHeadOfSection } from "@/lib/dal/teacher-panel";
import { getTestForTeacher } from "@/lib/dal/tests";
import type { Actor } from "@/lib/services/core";
import {
  assignmentProblem,
  NO_TEACHER,
  studentsProblem,
  teacherIdOf,
} from "@/lib/services/teacher";

type Input = Record<string, unknown>;

const idsIn = (entries: unknown, field: string) =>
  ((entries ?? []) as Input[]).flatMap((entry) =>
    entry[field] ? [String(entry[field])] : []
  );

/** The fields checked below. A test fails when a teacher's tool has another. */
export const CHECKED_IDS = [
  "paper_id",
  "document_id",
  "test_id",
  "exam_id",
  "section_id",
  "subject_id",
  "student_id",
];

/**
 * Says what in the input is not this teacher's, or null when all of it is. A
 * preview shows real names, so this comes before one is made. The shared
 * function checks again when the change runs.
 */
export async function outOfReach(actor: Actor, input: Input) {
  const teacherId = await teacherIdOf(actor);
  if (!teacherId) return NO_TEACHER;
  const { paper_id, document_id, test_id, exam_id, entries } = input;

  if (paper_id && !(await getPaper(String(paper_id), teacherId))) return "Paper not found.";
  if (document_id && !(await getOwnDocument(actor.userId, String(document_id)))) {
    return "Document not found.";
  }

  let sectionId = input.section_id ? String(input.section_id) : null;
  if (sectionId) {
    const subject = input.subject_id ? String(input.subject_id) : undefined;
    const isHead = !subject && (await isActiveHeadOfSection(teacherId, sectionId));
    const problem = isHead ? null : await assignmentProblem(teacherId, sectionId, subject);
    if (problem) return problem;
  }
  if (test_id) {
    const test = await getTestForTeacher(String(test_id), teacherId);
    if (!test) return "Test not found.";
    sectionId = test.section_id;
  }
  if (exam_id) {
    const exam = await getExamForTeacher(String(exam_id), teacherId);
    if (!exam) return "Exam not found.";
    sectionId = exam.section_id;
  }

  const students = idsIn(entries, "student_id");
  const subjects = new Set(idsIn(entries, "subject_id"));
  if (!sectionId) return students.length + subjects.size > 0 ? "Say which section." : null;
  for (const subject of subjects) {
    const problem = await assignmentProblem(teacherId, sectionId, subject);
    if (problem) return problem;
  }
  return studentsProblem(sectionId, students);
}
