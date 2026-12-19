import "server-only";

import type { z } from "zod";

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
  createMaintenanceSchema,
  updateMaintenanceSchema,
} from "@/validations/maintenance";
import { plainError } from "@/lib/utils/plain-messages";

const PAGES = ["/admin/maintenance"];

function toCostRow(data: z.output<typeof createMaintenanceSchema>) {
  return {
    title: data.title,
    description: data.description || null,
    amount: data.amount,
    month: data.month,
    year: data.year,
    category: data.category || null,
  };
}

export async function createMaintenanceCost(actor: Actor, input: unknown) {
  requireRole(actor, "admin");
  const parsed = createMaintenanceSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "Invalid expense data.");

  const { error } = await createSupabaseAdmin()
    .from("maintenance_costs")
    .insert(toCostRow(parsed.data));
  if (error) return fail(plainError(error));

  return done("Expense recorded.", PAGES);
}

export async function updateMaintenanceCost(actor: Actor, input: unknown) {
  requireRole(actor, "admin");
  const parsed = updateMaintenanceSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "Invalid expense data.");

  const { error } = await createSupabaseAdmin()
    .from("maintenance_costs")
    .update({ ...toCostRow(parsed.data), updated_at: new Date().toISOString() })
    .eq("id", parsed.data.id);
  if (error) return fail(plainError(error));

  return done("Expense updated.", PAGES);
}

export async function deleteMaintenanceCost(
  actor: Actor,
  input: { id: unknown }
) {
  requireRole(actor, "admin");
  const id = rowId(input);
  if (!id) return fail("Expense not found.");

  const { error } = await createSupabaseAdmin()
    .from("maintenance_costs")
    .delete()
    .eq("id", id);
  if (error) return fail(plainError(error), PAGES);

  return done("Expense deleted.", PAGES);
}
