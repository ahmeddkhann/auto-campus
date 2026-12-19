import "server-only";

import type { z } from "zod";

import { sendStudentEnrollmentEmail } from "@/lib/auth/mail";
import { syncStudentSubjectsFromSection } from "@/lib/dal/sections";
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
      "Student was created but class subjects could not be applied. Edit the student or update section subjects."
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
  const { error } = await createSupabaseAdmin()
    .from("students")
    .update({
      ...toStudentRow(parsed.data),
      updated_at: new Date().toISOString(),
    })
    .eq("id", id);
  if (error) return fail(plainError(error));

  try {
    await syncStudentSubjectsFromSection(id, section_id);
  } catch (syncError) {
    console.error(syncError);
    return fail("Could not sync student subjects from the section.");
  }

  return done("Student updated.", ["/admin/students", `/admin/students/${id}`]);
}

export async function deleteStudent(actor: Actor, input: { id: unknown }) {
  requireRole(actor, "admin");
  const id = rowId(input);
  if (!id) return fail("Student not found.");

  const pages = ["/admin/students"];
  const admin = createSupabaseAdmin();
  await admin.from("student_subjects").delete().eq("student_id", id);
  const { error } = await admin.from("students").delete().eq("id", id);
  if (error) return fail(plainError(error), pages);

  return done("Student deleted.", pages);
}
