import { createSupabaseAdmin } from "@/lib/supabase/admin";

/** Missing until `supabase_migration/migrations.sql` has been run. Everyone is on then. */
export function isSwitchedOff(profile: { is_active?: boolean }) {
  return profile.is_active === false;
}

/**
 * Whether a signed-in person may still use the app. A session lasts a week, so
 * this is asked on every request: the person may be switched off or deleted.
 */
export async function mayUseApp(userId: string) {
  const { data, error } = await createSupabaseAdmin()
    .from("profiles")
    .select("*")
    .eq("id", userId)
    .maybeSingle();
  if (error) {
    // Without the database no page works either. Nobody is signed out for that.
    console.error("Could not check the account:", error.message);
    return true;
  }
  return data !== null && !isSwitchedOff(data);
}
