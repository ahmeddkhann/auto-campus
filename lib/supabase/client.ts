"use client";

import { createBrowserClient } from "@supabase/ssr";

import {
  getSupabasePublishableKey,
  getSupabaseUrl,
} from "@/lib/supabase/env";
import type { Database } from "@/lib/types/database";

/**
 * Creates a Supabase client for use in Client Components.
 */
export function createClient() {
  return createBrowserClient<Database>(
    getSupabaseUrl()!,
    getSupabasePublishableKey()!
  );
}
