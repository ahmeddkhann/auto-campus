import "server-only";

import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { done, fail, requireRole, rowId, type Actor } from "@/lib/services/core";
import { plainError } from "@/lib/utils/plain-messages";

/** Creates a login and its profile. The caller checks permission first. */
export async function createAccount(
  role: Actor["role"],
  account: {
    full_name: string;
    email: string;
    password: string;
    phone?: string;
  }
): Promise<{ id: string } | { error: string }> {
  const admin = createSupabaseAdmin();
  const { data, error } = await admin.auth.admin.createUser({
    email: account.email,
    password: account.password,
    email_confirm: true,
    user_metadata: { full_name: account.full_name },
  });

  if (error || !data.user) {
    if (error?.message.toLowerCase().includes("already")) {
      return { error: "An account with this email already exists." };
    }
    return { error: plainError(error, "The account could not be created. Please try again.") };
  }

  const { error: profileError } = await admin.from("profiles").insert({
    id: data.user.id,
    full_name: account.full_name,
    email: account.email,
    role,
    phone: account.phone || null,
  });

  if (profileError) {
    await admin.auth.admin.deleteUser(data.user.id);
    return { error: plainError(profileError) };
  }

  return { id: data.user.id };
}

/**
 * Lets a teacher or another admin sign in, or stops them at once. `id` is the
 * `profiles.id`. Nothing of theirs is deleted.
 */
export async function setAccountActive(
  actor: Actor,
  input: { id: unknown; active: boolean }
) {
  requireRole(actor, "admin");
  const id = rowId(input);
  if (!id) return fail("Person not found.");
  // This also means there is always one admin left who can sign in.
  if (id === actor.userId) return fail("You cannot switch off your own account.");

  const admin = createSupabaseAdmin();
  const { data: person, error: findError } = await admin
    .from("profiles")
    .select("full_name, role")
    .eq("id", id)
    .maybeSingle();
  if (findError) return fail(plainError(findError));
  if (!person || (person.role !== "teacher" && person.role !== "admin")) {
    return fail("Person not found.");
  }

  // The login service has no "for ever", so a ban lasts a hundred years.
  const setLogin = (active: boolean) =>
    admin.auth.admin.updateUserById(id, {
      ban_duration: active ? "none" : "876000h",
    });
  const { error: loginError } = await setLogin(input.active);
  if (loginError) return fail(plainError(loginError));

  const { error } = await admin
    .from("profiles")
    .update({ is_active: input.active, updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) {
    await setLogin(!input.active);
    return fail(plainError(error));
  }

  return done(
    `${person.full_name} ${input.active ? "can sign in again" : "is switched off"}.`,
    [person.role === "admin" ? "/admin/admins" : "/admin/teachers"]
  );
}
