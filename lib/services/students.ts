import "server-only";

import type { z } from "zod";

import { sendStudentEnrollmentEmail } from "@/lib/auth/mail";
import {
  changeStudentSubjects,
  syncStudentSubjectsFromSection,
} from "@/lib/dal/sections";
import { getSchoolName } from "@/lib/dal/settings";
import {
  done,
  fail,
  invalid,
  requireRole,
  rowId,
  type Actor,
} from "@/lib/services/core";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import {
  createStudentSchema,
  studentSubjectsSchema,
  updateStudentSchema,
} from "@/validations/student";
import { plainError } from "@/lib/utils/plain-messages";

function toStudentRow(data: z.output<typeof createStudentSchema>) {
  const vehicleId = data.vehicle_id || null;
  return {
    full_name: data.full_name,
    email: data.email.toLowerCase(),
    roll_number: data.roll_number,
    father_name: data.father_name || null,
    mother_name: data.mother_name || null,
    date_of_birth: data.date_of_birth || null,
    gender: data.gender || null,
    address: data.address || null,
    phone: data.phone || null,
    section_id: data.section_id,
    status: data.status,
    vehicle_id: vehicleId,
    uses_transport: Boolean(vehicleId),
  };
}

export async function createStudent(actor: Actor, input: unknown) {
  requireRole(actor, "admin");
  const parsed = createStudentSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "Invalid student data.");

  const admin = createSupabaseAdmin();
  const { data: student, error } = await admin
    .from("students")
    .insert(toStudentRow(parsed.data))
    .select("id, full_name, email")
    .single();

  if (error || !student) {
    return fail(error ? plainError(error) : "Could not create student.");
  }

  try {
    await syncStudentSubjectsFromSection(student.id, parsed.data.section_id);
  } catch (syncError) {
    console.error(syncError);
    return fail(
      "The student was added, but not their subjects. Tick the student in the list and press Give subjects."
    );
  }

  if (student.email) {
    try {
      await sendStudentEnrollmentEmail({
        to: student.email,
        fullName: student.full_name,
        schoolName: await getSchoolName(),
      });
    } catch (mailError) {
      console.error("Could not send student enrollment email:", mailError);
    }
  }

  return done("Student created.", ["/admin/students"], { id: student.id });
}

export async function updateStudent(actor: Actor, input: unknown) {
  requireRole(actor, "admin");
  const parsed = updateStudentSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "Invalid student data.");

  const { id, section_id } = parsed.data;
  const admin = createSupabaseAdmin();
  const { data: old, error: findError } = await admin
    .from("students")
    .select("section_id")
    .eq("id", id)
    .maybeSingle();
  if (findError) return fail(plainError(findError));
  if (!old) return fail("Student not found.");

  const { error } = await admin
    .from("students")
    .update({
      ...toStudentRow(parsed.data),
      updated_at: new Date().toISOString(),
    })
    .eq("id", id);
  if (error) return fail(plainError(error));

  const pages = ["/admin/students", `/admin/students/${id}`];
  // In the same section they keep their subjects, also those given by hand.
  if (old.section_id !== section_id) {
    try {
      await syncStudentSubjectsFromSection(id, section_id);
    } catch (syncError) {
      console.error(syncError);
      return fail(
        "The student was moved, but not their subjects. Tick the student in the list and press Give subjects.",
        pages
      );
    }
  }

  return done("Student updated.", pages);
}

/** Gives subjects to several students at once, or takes them away. */
export async function changeSubjectsOfStudents(actor: Actor, input: unknown) {
  requireRole(actor, "admin");
  const parsed = studentSubjectsSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "Invalid subjects.");

  const { student_ids, subject_ids, change } = parsed.data;
  const pages = ["/admin/students", { layout: "/admin/students/[id]" }];
  try {
    await changeStudentSubjects(
      student_ids,
      change === "give" ? { add: subject_ids } : { remove: subject_ids }
    );
  } catch (error) {
    return fail(plainError(error as Error), pages);
  }

  const who = student_ids.length === 1 ? "1 student" : `${student_ids.length} students`;
  return done(
    change === "give" ? `Subjects given to ${who}.` : `Subjects taken from ${who}.`,
    pages
  );
}

export async function deleteStudent(actor: Actor, input: { id: unknown }) {
  requireRole(actor, "admin");
  const id = rowId(input);
  if (!id) return fail("Student not found.");

  // One step in the database: when it is refused, no subject is lost.
  const { error } = await createSupabaseAdmin().rpc("delete_student", {
    p_student: id,
  });
  if (error) return fail(plainError(error));

  return done("Student deleted.", ["/admin/students"]);
}
