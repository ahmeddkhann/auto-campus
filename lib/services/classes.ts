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
import {
  admissionRulesSchema,
  sectionSchema,
  sectionUpdateSchema,
} from "@/validations/class";
import { plainError } from "@/lib/utils/plain-messages";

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
        : plainError(error)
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
  if (error) return fail(plainError(error));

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
  if (error) return fail(plainError(error), PAGES);

  return done("Section deleted.", PAGES);
}

/** Saves the ages a class is for, and how many students fit in its sections. */
export async function saveAdmissionRules(actor: Actor, input: unknown) {
  requireRole(actor, "admin");
  const parsed = admissionRulesSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "Invalid admission rules.");
  const { class_id, sections = [], ...ages } = parsed.data;

  const supabase = createSupabaseAdmin();
  if (Object.values(ages).some((age) => age !== undefined)) {
    const { data, error } = await supabase
      .from("classes")
      .update(ages)
      .eq("id", class_id)
      .select("id");
    if (error) {
      return fail(
        error.message.includes("classes_age_range_check")
          ? "The youngest age is above the oldest."
          : plainError(error)
      );
    }
    if (data.length === 0) return fail("Class not found.");
  }
  for (const { section_id, capacity } of sections) {
    const { error } = await supabase
      .from("sections")
      .update({ capacity })
      .eq("id", section_id)
      .eq("class_id", class_id);
    if (error) return fail(plainError(error), PAGES);
  }
  return done("Admission rules saved.", PAGES);
}
