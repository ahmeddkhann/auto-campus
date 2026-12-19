import "server-only";

import { isActiveHeadOfSection } from "@/lib/dal/teacher-panel";
import {
  done,
  fail,
  invalid,
  requireRole,
  type Actor,
} from "@/lib/services/core";
import { NO_TEACHER, teacherIdOf } from "@/lib/services/teacher";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import {
  bulkStudentAttendanceSchema,
  bulkTeacherAttendanceSchema,
} from "@/validations/attendance";
import { plainError } from "@/lib/utils/plain-messages";

export async function saveTeacherAttendance(actor: Actor, input: unknown) {
  requireRole(actor, "admin");
  const parsed = bulkTeacherAttendanceSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "Invalid attendance data.");

  const { date, entries } = parsed.data;
  const admin = createSupabaseAdmin();

  for (const entry of entries) {
    const { data: existing } = await admin
      .from("teacher_attendance")
      .select("id")
      .eq("teacher_id", entry.teacher_id)
      .eq("date", date)
      .maybeSingle();

    const mark = {
      status: entry.status,
      remarks: entry.remarks || null,
      marked_by: actor.userId,
    };
    const { error } = existing
      ? await admin
          .from("teacher_attendance")
          .update({ ...mark, updated_at: new Date().toISOString() })
          .eq("id", existing.id)
      : await admin
          .from("teacher_attendance")
          .insert({ teacher_id: entry.teacher_id, date, ...mark });
    if (error) return fail(plainError(error));
  }

  return done("Attendance saved.", [
    "/admin/attendance/teachers",
    "/admin/attendance/teachers/history",
    "/admin/attendance/reports",
  ]);
}

/** Only the active head teacher of the section may do this. */
export async function saveStudentAttendance(actor: Actor, input: unknown) {
  const teacherId = await teacherIdOf(actor);
  if (!teacherId) return fail(NO_TEACHER);

  const parsed = bulkStudentAttendanceSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "Invalid attendance data.");

  const { date, section_id, entries } = parsed.data;
  if (!(await isActiveHeadOfSection(teacherId, section_id))) {
    return fail(
      "Only the head teacher of this section can mark attendance."
    );
  }

  // Ensure students belong to this section
  const admin = createSupabaseAdmin();
  const { data: sectionStudents, error: studentsError } = await admin
    .from("students")
    .select("id")
    .eq("section_id", section_id)
    .in(
      "id",
      entries.map((entry) => entry.student_id)
    );
  if (studentsError) return fail(plainError(studentsError));
  const allowed = new Set((sectionStudents ?? []).map((s) => s.id));
  if (allowed.size !== entries.length) {
    return fail("One or more students are not in this section.");
  }

  for (const entry of entries) {
    const { data: existing } = await admin
      .from("student_attendance")
      .select("id")
      .eq("student_id", entry.student_id)
      .eq("date", date)
      .maybeSingle();

    const mark = {
      section_id,
      status: entry.status,
      remarks: entry.remarks || null,
      marked_by: teacherId,
    };
    const { error } = existing
      ? await admin
          .from("student_attendance")
          .update({ ...mark, updated_at: new Date().toISOString() })
          .eq("id", existing.id)
      : await admin
          .from("student_attendance")
          .insert({ student_id: entry.student_id, date, ...mark });
    if (error) return fail(plainError(error));
  }

  return done("Student attendance saved.", [
    "/teacher/attendance",
    "/teacher/attendance/history",
  ]);
}
