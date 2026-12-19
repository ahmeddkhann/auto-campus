import "server-only";

import { createSupabaseAdmin } from "@/lib/supabase/admin";
import type { Actor } from "@/lib/services/core";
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
