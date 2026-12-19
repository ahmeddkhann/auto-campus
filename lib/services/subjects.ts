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
import { subjectSchema, subjectUpdateSchema } from "@/validations/subject";
import { plainError } from "@/lib/utils/plain-messages";

const PAGES = ["/admin/subjects"];

export async function createSubject(actor: Actor, input: unknown) {
  requireRole(actor, "admin");
  const parsed = subjectSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "Invalid subject.");

  const { error } = await createSupabaseAdmin().from("subjects").insert({
    name: parsed.data.name,
    code: parsed.data.code.toUpperCase(),
  });
  if (error) {
    return fail(
      isDuplicate(error)
        ? "A subject with that code already exists."
        : plainError(error)
    );
  }

  return done("Subject created.", PAGES);
}

export async function updateSubject(actor: Actor, input: unknown) {
  requireRole(actor, "admin");
  const parsed = subjectUpdateSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "Invalid subject.");

  const { error } = await createSupabaseAdmin()
    .from("subjects")
    .update({
      name: parsed.data.name,
      code: parsed.data.code.toUpperCase(),
    })
    .eq("id", parsed.data.id);
  if (error) return fail(plainError(error));

  return done("Subject updated.", PAGES);
}

export async function deleteSubject(actor: Actor, input: { id: unknown }) {
  requireRole(actor, "admin");
  const id = rowId(input);
  if (!id) return fail("Subject not found.");

  const { error } = await createSupabaseAdmin()
    .from("subjects")
    .delete()
    .eq("id", id);
  if (error) return fail(plainError(error), PAGES);

  return done("Subject deleted.", PAGES);
}
