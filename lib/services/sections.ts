import "server-only";

import {
  changeStudentSubjects,
  getSectionSubjectIds,
  listStudentIdsInSection,
} from "@/lib/dal/sections";
import {
  done,
  fail,
  invalid,
  requireRole,
  type Actor,
} from "@/lib/services/core";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { expiresAtForDuration } from "@/lib/utils/head-teacher";
import {
  appointPermanentHeadSchema,
  appointTemporaryHeadSchema,
  assignTeacherToSectionSchema,
  removeHeadSchema,
  removeTeacherFromSectionSchema,
  sectionSubjectsSchema,
} from "@/validations/section";
import { plainError } from "@/lib/utils/plain-messages";

function sectionPages(sectionId: string) {
  return [
    `/admin/classes/sections/${sectionId}`,
    "/admin/classes",
    "/admin/teachers",
    "/admin/students",
  ];
}

export async function updateSectionSubjects(actor: Actor, input: unknown) {
  requireRole(actor, "admin");
  const parsed = sectionSubjectsSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "Invalid subjects.");

  const { section_id, subject_ids } = parsed.data;
  const admin = createSupabaseAdmin();

  // Only what changed, so a student keeps the subjects they got on their own.
  // The section is saved last: after a failure, saving again does the rest.
  let added: string[];
  let removed: string[];
  try {
    const old = await getSectionSubjectIds(section_id);
    added = [...new Set(subject_ids)].filter((id) => !old.includes(id));
    removed = old.filter((id) => !subject_ids.includes(id));
    await changeStudentSubjects(await listStudentIdsInSection(section_id), {
      add: added,
      remove: removed,
    });
  } catch (error) {
    return fail(plainError(error as Error), sectionPages(section_id));
  }

  if (removed.length) {
    const { error } = await admin
      .from("section_subjects")
      .delete()
      .eq("section_id", section_id)
      .in("subject_id", removed);
    if (error) return fail(plainError(error), sectionPages(section_id));
  }
  if (added.length) {
    const { error } = await admin
      .from("section_subjects")
      .insert(added.map((subject_id) => ({ section_id, subject_id })));
    if (error) return fail(plainError(error), sectionPages(section_id));
  }

  // Drop teacher_subject rows for subjects no longer offered in this section.
  const { data: teacherSubjects } = await admin
    .from("teacher_subjects")
    .select("id, subject_id")
    .eq("section_id", section_id);

  const allowed = new Set(subject_ids);
  const staleIds = (teacherSubjects ?? [])
    .filter((row) => !allowed.has(row.subject_id))
    .map((row) => row.id);

  if (staleIds.length) {
    await admin.from("teacher_subjects").delete().in("id", staleIds);
  }

  return done(
    "Subjects saved, for the section and its students.",
    sectionPages(section_id)
  );
}

export async function assignTeacherToSection(actor: Actor, input: unknown) {
  requireRole(actor, "admin");
  const parsed = assignTeacherToSectionSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "Invalid assignment.");

  const { section_id, teacher_id, subject_ids } = parsed.data;
  const admin = createSupabaseAdmin();

  if (!(await teacherIsInSection(teacher_id, section_id))) {
    const { error } = await admin
      .from("teacher_sections")
      .insert({ section_id, teacher_id });
    if (error) return fail(plainError(error));
  }

  await admin
    .from("teacher_subjects")
    .delete()
    .eq("section_id", section_id)
    .eq("teacher_id", teacher_id);

  if (subject_ids.length) {
    const { error } = await admin
      .from("teacher_subjects")
      .insert(
        subject_ids.map((subject_id) => ({ teacher_id, section_id, subject_id }))
      );
    if (error) return fail(plainError(error));
  }

  return done("Teacher assigned to section.", sectionPages(section_id));
}

export async function removeTeacherFromSection(actor: Actor, input: unknown) {
  requireRole(actor, "admin");
  const parsed = removeTeacherFromSectionSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "Invalid assignment.");

  const { section_id, teacher_id } = parsed.data;
  const admin = createSupabaseAdmin();

  // Also remove head-teacher roles for this section if this teacher holds them.
  await admin
    .from("section_head_teachers")
    .delete()
    .eq("section_id", section_id)
    .eq("teacher_id", teacher_id);

  await admin
    .from("teacher_subjects")
    .delete()
    .eq("section_id", section_id)
    .eq("teacher_id", teacher_id);

  const { error } = await admin
    .from("teacher_sections")
    .delete()
    .eq("section_id", section_id)
    .eq("teacher_id", teacher_id);
  if (error) return fail(plainError(error), sectionPages(section_id));

  return done("Teacher removed from section.", sectionPages(section_id));
}

async function teacherIsInSection(teacherId: string, sectionId: string) {
  const { data } = await createSupabaseAdmin()
    .from("teacher_sections")
    .select("id")
    .eq("section_id", sectionId)
    .eq("teacher_id", teacherId)
    .maybeSingle();
  return Boolean(data);
}

async function teacherIsActiveHeadElsewhere(
  teacherId: string,
  excludeSectionId?: string
) {
  const admin = createSupabaseAdmin();
  const { data, error } = await admin
    .from("section_head_teachers")
    .select("id, section_id, type, expires_at")
    .eq("teacher_id", teacherId);

  if (error) throw error;

  const now = Date.now();
  return (data ?? []).some((row) => {
    if (excludeSectionId && row.section_id === excludeSectionId) return false;
    if (row.type === "permanent") return true;
    if (row.type === "temporary" && row.expires_at) {
      return new Date(row.expires_at).getTime() > now;
    }
    return false;
  });
}

export async function appointPermanentHeadTeacher(actor: Actor, input: unknown) {
  requireRole(actor, "admin");
  const parsed = appointPermanentHeadSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "Invalid appointment.");

  const { section_id, teacher_id } = parsed.data;
  if (!(await teacherIsInSection(teacher_id, section_id))) {
    return fail(
      "Assign the teacher to this section before making them head teacher."
    );
  }
  if (await teacherIsActiveHeadElsewhere(teacher_id, section_id)) {
    return fail("This teacher is already a head teacher of another section.");
  }

  // Replace existing permanent head for this section.
  const admin = createSupabaseAdmin();
  await admin
    .from("section_head_teachers")
    .delete()
    .eq("section_id", section_id)
    .eq("type", "permanent");

  const { error } = await admin.from("section_head_teachers").insert({
    section_id,
    teacher_id,
    type: "permanent",
    expires_at: null,
    duration: null,
    appointed_by: actor.userId,
  });
  if (error) return fail(plainError(error));

  return done("Permanent head teacher appointed.", sectionPages(section_id));
}

export async function appointTemporaryHeadTeacher(actor: Actor, input: unknown) {
  requireRole(actor, "admin");
  const parsed = appointTemporaryHeadSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "Invalid appointment.");

  const { section_id, teacher_id, duration } = parsed.data;
  if (!(await teacherIsInSection(teacher_id, section_id))) {
    return fail(
      "Assign the teacher to this section before making them temporary head."
    );
  }
  if (await teacherIsActiveHeadElsewhere(teacher_id)) {
    return fail(
      "Temporary head must not already be a head teacher of any section."
    );
  }

  // Replace current temporary head for this section.
  const admin = createSupabaseAdmin();
  await admin
    .from("section_head_teachers")
    .delete()
    .eq("section_id", section_id)
    .eq("type", "temporary");

  const { error } = await admin.from("section_head_teachers").insert({
    section_id,
    teacher_id,
    type: "temporary",
    duration,
    expires_at: expiresAtForDuration(duration),
    appointed_by: actor.userId,
  });
  if (error) return fail(plainError(error));

  return done("Temporary head teacher appointed.", sectionPages(section_id));
}

export async function removeHeadTeacher(actor: Actor, input: unknown) {
  requireRole(actor, "admin");
  const parsed = removeHeadSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "Invalid head teacher.");

  const admin = createSupabaseAdmin();
  const { data } = await admin
    .from("section_head_teachers")
    .select("section_id")
    .eq("id", parsed.data.id)
    .maybeSingle();
  const pages = data?.section_id ? sectionPages(data.section_id) : [];

  const { error } = await admin
    .from("section_head_teachers")
    .delete()
    .eq("id", parsed.data.id);
  if (error) return fail(plainError(error), pages);

  return done("Head teacher removed.", pages);
}
