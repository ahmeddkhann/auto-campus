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
import { imposeFineSchema } from "@/validations/fine";
import { plainError } from "@/lib/utils/plain-messages";

const PAGES = ["/admin/fines"];

export async function imposeFine(actor: Actor, input: unknown) {
  requireRole(actor, "admin");
  const parsed = imposeFineSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "Invalid fine.");

  const { error } = await createSupabaseAdmin().from("student_fines").insert({
    student_id: parsed.data.student_id,
    amount: parsed.data.amount,
    reason: parsed.data.reason,
    imposed_by: actor.userId,
    is_paid: false,
  });
  if (error) return fail(plainError(error));

  return done("Fine imposed.", PAGES);
}

export async function markFinePaid(actor: Actor, input: { id: unknown }) {
  requireRole(actor, "admin");
  const id = rowId(input);
  if (!id) return fail("Fine not found.");

  const now = new Date().toISOString();
  const { error } = await createSupabaseAdmin()
    .from("student_fines")
    .update({ is_paid: true, paid_at: now, updated_at: now })
    .eq("id", id);
  if (error) return fail(plainError(error), PAGES);

  return done("Fine marked as paid.", PAGES);
}
