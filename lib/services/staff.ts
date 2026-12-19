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
import { prepareAvatarChange, type AvatarChange } from "@/lib/storage/avatars";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import {
  principalSchema,
  supportStaffSchema,
  supportStaffUpdateSchema,
} from "@/validations/staff";
import { plainError } from "@/lib/utils/plain-messages";

function toStaffRow(data: z.output<typeof supportStaffSchema>) {
  return {
    full_name: data.full_name,
    phone: data.phone || null,
    designation: data.designation || null,
    salary: data.salary,
  };
}

export async function createSupportStaff(actor: Actor, input: unknown) {
  requireRole(actor, "admin");
  const parsed = supportStaffSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "Invalid staff data.");

  const { error } = await createSupabaseAdmin()
    .from("support_staff")
    .insert(toStaffRow(parsed.data));
  if (error) return fail(plainError(error));

  return done("Support staff added.", ["/admin/staff"]);
}

export async function updateSupportStaff(actor: Actor, input: unknown) {
  requireRole(actor, "admin");
  const parsed = supportStaffUpdateSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "Invalid staff data.");

  const { error } = await createSupabaseAdmin()
    .from("support_staff")
    .update({ ...toStaffRow(parsed.data), updated_at: new Date().toISOString() })
    .eq("id", parsed.data.id);
  if (error) return fail(plainError(error));

  return done("Support staff updated.", [
    "/admin/staff",
    `/admin/staff/${parsed.data.id}`,
  ]);
}

export async function deleteSupportStaff(actor: Actor, input: { id: unknown }) {
  requireRole(actor, "admin");
  const id = rowId(input);
  if (!id) return fail("Support staff not found.");

  const pages = ["/admin/staff"];
  const { error } = await createSupabaseAdmin()
    .from("support_staff")
    .delete()
    .eq("id", id);
  if (error) return fail(plainError(error), pages);

  return done("Support staff deleted.", pages);
}

/** Creates the principal the first time, and updates them after that. */
export async function savePrincipal(
  actor: Actor,
  input: unknown,
  photo: AvatarChange = { file: null, remove: false }
) {
  requireRole(actor, "admin");
  const parsed = principalSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "Invalid principal data.");

  const admin = createSupabaseAdmin();
  const { data: existing } = await admin
    .from("principal")
    .select("id, avatar_url")
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  const avatar = await prepareAvatarChange(
    photo,
    "principal",
    existing?.avatar_url
  );
  if ("error" in avatar) return fail(avatar.error);

  const payload = {
    full_name: parsed.data.full_name,
    phone: parsed.data.phone || null,
    email: parsed.data.email || null,
    qualification: parsed.data.qualification || null,
    salary: parsed.data.salary,
    ...(avatar.value !== undefined && { avatar_url: avatar.value }),
    updated_at: new Date().toISOString(),
  };
  const { error } = existing?.id
    ? await admin.from("principal").update(payload).eq("id", existing.id)
    : await admin.from("principal").insert(payload);
  if (error) {
    await avatar.rollback();
    return fail(plainError(error));
  }
  await avatar.commit();

  return done("Principal saved.", ["/admin/staff/principal", "/admin/salaries"]);
}
