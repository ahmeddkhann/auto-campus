import "server-only";

import {
  done,
  fail,
  invalid,
  requireRole,
  rowId,
  type Actor,
} from "@/lib/services/core";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { grantScholarshipSchema } from "@/validations/scholarship";
import { plainError } from "@/lib/utils/plain-messages";

const PAGES = ["/admin/scholarships"];

export async function grantScholarship(actor: Actor, input: unknown) {
  requireRole(actor, "admin");
  const parsed = grantScholarshipSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "Invalid scholarship.");

  const admin = createSupabaseAdmin();
  const { data: existing } = await admin
    .from("student_scholarships")
    .select("id")
    .eq("student_id", parsed.data.student_id)
    .eq("academic_year", parsed.data.academic_year)
    .eq("is_active", true)
    .maybeSingle();
  if (existing) {
    return fail(
      "This student already has an active scholarship for that academic year. Stop it first."
    );
  }

  const { error } = await admin.from("student_scholarships").insert({
    student_id: parsed.data.student_id,
    scholarship_percent: parsed.data.scholarship_percent,
    reason: parsed.data.reason || null,
    academic_year: parsed.data.academic_year,
    granted_by: actor.userId,
    is_active: true,
  });
  if (error) return fail(plainError(error));

  return done("Scholarship granted.", PAGES);
}

export async function deactivateScholarship(
  actor: Actor,
  input: { id: unknown }
) {
  requireRole(actor, "admin");
  const id = rowId(input);
  if (!id) return fail("Scholarship not found.");

  const { error } = await createSupabaseAdmin()
    .from("student_scholarships")
    .update({ is_active: false, updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) return fail(plainError(error), PAGES);

  return done("Scholarship deactivated.", PAGES);
}
