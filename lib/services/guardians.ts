import "server-only";

import { endSessionsOfStudent } from "@/lib/auth/parent";
import {
  done,
  fail,
  invalid,
  requireRole,
  type Actor,
} from "@/lib/services/core";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { guardianContactSchema } from "@/validations/student";
import { plainError } from "@/lib/utils/plain-messages";

/**
 * Saves how to reach a student's guardian. A confirmed email or phone can be
 * used to see the child's records, so a new value is never confirmed by itself.
 * Fields that are not given stay as they are.
 */
export async function saveGuardianContact(actor: Actor, input: unknown) {
  requireRole(actor, "admin");
  const parsed = guardianContactSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "Invalid contact.");
  const { student_id, ...given } = parsed.data;

  const supabase = createSupabaseAdmin();
  const { data: saved, error: loadError } = await supabase
    .from("students")
    .select(
      "guardian_email, guardian_email_confirmed_at, guardian_phone, guardian_phone_confirmed_at"
    )
    .eq("id", student_id)
    .maybeSingle();
  if (loadError || !saved) return fail("Student not found.");

  const now = new Date().toISOString();
  function next(
    oldValue: string | null,
    oldConfirmed: string | null,
    newValue: string | undefined,
    confirm: boolean | undefined
  ) {
    const value = newValue === undefined ? oldValue : newValue || null;
    const stillConfirmed = value === oldValue ? oldConfirmed : null;
    const confirmed = confirm ?? Boolean(stillConfirmed);
    return { value, confirmed: value && confirmed ? (stillConfirmed ?? now) : null };
  }
  const email = next(
    saved.guardian_email,
    saved.guardian_email_confirmed_at,
    given.guardian_email,
    given.email_confirmed
  );
  const phone = next(
    saved.guardian_phone,
    saved.guardian_phone_confirmed_at,
    given.guardian_phone,
    given.phone_confirmed
  );

  const { error } = await supabase
    .from("students")
    .update({
      guardian_email: email.value,
      guardian_email_confirmed_at: email.confirmed,
      guardian_phone: phone.value,
      guardian_phone_confirmed_at: phone.confirmed,
      updated_at: now,
    })
    .eq("id", student_id);
  if (error) return fail(plainError(error));
  // Whoever signed in with the old email must not go on reading.
  if (email.value !== saved.guardian_email || !email.confirmed) {
    await endSessionsOfStudent(student_id);
  }

  return done("Guardian contact saved.", [
    `/admin/students/${student_id}`,
    "/admin/fees/reminders",
  ]);
}
