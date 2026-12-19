import "server-only";

import { createSupabaseAdmin } from "@/lib/supabase/admin";

/** Throws when it cannot tell, so that a failure never opens the signup page. */
export async function hasAdmin() {
  const { data, error } = await createSupabaseAdmin()
    .from("profiles")
    .select("id")
    .eq("role", "admin")
    .limit(1);
  if (error) throw error;
  return data.length > 0;
}

export async function listAdmins(search?: string) {
  const admin = createSupabaseAdmin();
  let query = admin
    .from("profiles")
    .select("id, full_name, email, phone, avatar_url, created_at")
    .eq("role", "admin")
    .order("created_at", { ascending: false });

  if (search?.trim()) {
    const term = `%${search.trim()}%`;
    query = query.or(`full_name.ilike.${term},email.ilike.${term}`);
  }

  const { data, error } = await query;

  if (error) {
    throw error;
  }

  return data ?? [];
}
