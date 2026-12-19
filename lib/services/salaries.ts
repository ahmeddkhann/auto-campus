import "server-only";

import {
  done,
  fail,
  invalid,
  isDuplicate,
  requireRole,
  type Actor,
} from "@/lib/services/core";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { processSalariesSchema } from "@/validations/salary";
import { plainError } from "@/lib/utils/plain-messages";

/** Records salary payments for a month. Anyone already paid is skipped. */
export async function processMonthlySalaries(actor: Actor, input: unknown) {
  requireRole(actor, "admin");
  const parsed = processSalariesSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "Invalid salary data.");

  const admin = createSupabaseAdmin();
  let created = 0;
  let skipped = 0;

  for (const entry of parsed.data.entries) {
    const { error } = await admin.from("salary_payments").insert({
      employee_type: entry.employee_type,
      employee_id: entry.employee_id,
      month: parsed.data.month,
      year: parsed.data.year,
      base_salary: entry.base_salary,
      bonus: entry.bonus,
      total_amount: entry.base_salary + entry.bonus,
      paid_at: new Date().toISOString(),
    });
    if (!error) created += 1;
    else if (isDuplicate(error)) skipped += 1;
    else return fail(plainError(error));
  }

  return done(
    `Recorded ${created} salary payment(s). Skipped ${skipped} duplicate(s).`,
    ["/admin/salaries", "/admin/salaries/payments"],
    { created, skipped }
  );
}
