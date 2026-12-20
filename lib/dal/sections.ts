import "server-only";

import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { allRows } from "@/lib/supabase/all-rows";

export async function getSectionById(sectionId: string) {
  const admin = createSupabaseAdmin();
  const { data, error } = await admin
    .from("sections")
    .select("id, name, class_id, classes(id, name, sort_order)")
    .eq("id", sectionId)
    .maybeSingle();

  if (error) throw error;
  return data;
}

export async function listSectionSubjects(sectionId: string) {
  const admin = createSupabaseAdmin();
  const { data, error } = await admin
    .from("section_subjects")
    .select("id, subject_id, subjects(id, name, code)")
    .eq("section_id", sectionId);

  if (error) throw error;
  return data ?? [];
}

export async function listSectionTeachers(sectionId: string) {
  const admin = createSupabaseAdmin();
  const { data, error } = await admin
    .from("teacher_sections")
    .select(
      `
      teacher_id,
      teachers(
        id,
        employee_id,
        profiles(full_name, email),
        teacher_subjects(subject_id, section_id, subjects(id, name, code))
      )
    `
    )
    .eq("section_id", sectionId);

  if (error) throw error;
  return data ?? [];
}

export async function listSectionHeadTeachers(sectionId: string) {
  const admin = createSupabaseAdmin();
  const { data, error } = await admin
    .from("section_head_teachers")
    .select(
      `
      id,
      teacher_id,
      type,
      expires_at,
      duration,
      created_at,
      teachers(id, employee_id, profiles(full_name, email))
    `
    )
    .eq("section_id", sectionId)
    .order("created_at", { ascending: false });

  if (error) throw error;
  return data ?? [];
}

export async function getSectionSubjectIds(sectionId: string) {
  const admin = createSupabaseAdmin();
  const { data, error } = await admin
    .from("section_subjects")
    .select("subject_id")
    .eq("section_id", sectionId);

  if (error) throw error;
  return (data ?? []).map((row) => row.subject_id as string);
}

/** A list of ids has to fit in the address of a request. */
const STUDENTS_PER_REQUEST = 100;

/**
 * Gives subjects to students, or takes them away. Their other subjects stay,
 * and doing it twice changes nothing more.
 */
export async function changeStudentSubjects(
  studentIds: string[],
  { add = [], remove = [] }: { add?: string[]; remove?: string[] }
) {
  const admin = createSupabaseAdmin();
  for (let at = 0; at < studentIds.length; at += STUDENTS_PER_REQUEST) {
    const students = studentIds.slice(at, at + STUDENTS_PER_REQUEST);
    if (remove.length) {
      const { error } = await admin
        .from("student_subjects")
        .delete()
        .in("student_id", students)
        .in("subject_id", remove);
      if (error) throw error;
    }
    if (add.length) {
      const query = admin
        .from("student_subjects")
        .select("student_id, subject_id")
        .in("student_id", students)
        .in("subject_id", add)
        .order("id");
      const has = new Set(
        (await allRows((first, last) => query.range(first, last))).map(
          (row) => `${row.student_id} ${row.subject_id}`
        )
      );
      const missing = students.flatMap((student_id) =>
        add
          .filter((subject_id) => !has.has(`${student_id} ${subject_id}`))
          .map((subject_id) => ({ student_id, subject_id }))
      );
      if (missing.length) {
        const { error } = await admin.from("student_subjects").insert(missing);
        if (error) throw error;
      }
    }
  }
}

/** Replaces all subjects of a student with those of their section. */
export async function syncStudentSubjectsFromSection(
  studentId: string,
  sectionId: string
) {
  const admin = createSupabaseAdmin();
  const add = await getSectionSubjectIds(sectionId);
  const { data, error } = await admin
    .from("student_subjects")
    .select("subject_id")
    .eq("student_id", studentId);
  if (error) throw error;
  const remove = data
    .map((row) => row.subject_id)
    .filter((subject) => !add.includes(subject));
  await changeStudentSubjects([studentId], { add, remove });
}

/** The students of a section, whatever their status. */
export async function listStudentIdsInSection(sectionId: string) {
  const { data, error } = await createSupabaseAdmin()
    .from("students")
    .select("id")
    .eq("section_id", sectionId);
  if (error) throw error;
  return data.map((row) => row.id);
}

export function isActiveTemporaryHead(expiresAt: string | null) {
  if (!expiresAt) return false;
  return new Date(expiresAt).getTime() > Date.now();
}
