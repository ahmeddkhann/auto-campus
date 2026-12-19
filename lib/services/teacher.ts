import "server-only";

import {
  assertTeacherAssignedToSection,
  assertTeacherTeachesSubject,
} from "@/lib/dal/teacher-panel";
import { getTeacherIdByProfile } from "@/lib/dal/teachers";
import { requireRole, type Actor } from "@/lib/services/core";

export const NO_TEACHER = "Your teacher details could not be found. Please ask the school office.";

/** The `teachers.id` of the asking teacher, or null when there is no row. */
export async function teacherIdOf(actor: Actor) {
  requireRole(actor, "teacher");
  return getTeacherIdByProfile(actor.userId);
}

/** Why the teacher may not work on this section or subject, or null if they may. */
export async function assignmentProblem(
  teacherId: string,
  sectionId: string,
  subjectId?: string
): Promise<string | null> {
  try {
    await assertTeacherAssignedToSection(teacherId, sectionId);
    if (subjectId) {
      await assertTeacherTeachesSubject(teacherId, sectionId, subjectId);
    }
    return null;
  } catch (error) {
    return error instanceof Error
      ? error.message
      : subjectId
        ? "Not allowed for this assignment."
        : "Not assigned to this section.";
  }
}
