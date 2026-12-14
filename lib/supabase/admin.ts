import { createClient as createSupabaseClient } from "@supabase/supabase-js";

import {
  getSupabaseSecretKey,
  getSupabaseUrl,
} from "@/lib/supabase/env";
import type { Database } from "@/lib/types/database";

/**
 * Service-role/secret client for privileged server-side operations.
 * Never import this module into a Client Component.
 */
export function createSupabaseAdmin() {
  return createSupabaseClient<Database>(
    getSupabaseUrl()!,
    getSupabaseSecretKey()!,
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    }
  );
}
