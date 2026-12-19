import "server-only";

import {
  done,
  fail,
  invalid,
  isDuplicate,
  requireRole,
  rowId,
  type Actor,
} from "@/lib/services/core";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { sectionSchema, sectionUpdateSchema } from "@/validations/class";

const PAGES = ["/admin/classes"];

export async function createSection(actor: Actor, input: unknown) {
  requireRole(actor, "admin");
  const parsed = sectionSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "Invalid section.");

  const { error } = await createSupabaseAdmin()
    .from("sections")
    .insert(parsed.data);
  if (error) {
    return fail(
      isDuplicate(error)
        ? "That section already exists for this class."
        : error.message
    );
  }

  return done("Section created.", PAGES);
}

export async function updateSection(actor: Actor, input: unknown) {
  requireRole(actor, "admin");
  const parsed = sectionUpdateSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "Invalid section.");

  const { error } = await createSupabaseAdmin()
    .from("sections")
    .update({ name: parsed.data.name })
    .eq("id", parsed.data.id);
  if (error) return fail(error.message);

  return done("Section updated.", PAGES);
}

export async function deleteSection(actor: Actor, input: { id: unknown }) {
  requireRole(actor, "admin");
  const id = rowId(input);
  if (!id) return fail("Section not found.");

  const { error } = await createSupabaseAdmin()
    .from("sections")
    .delete()
    .eq("id", id);
  if (error) return fail(error.message, PAGES);

  return done("Section deleted.", PAGES);
}
