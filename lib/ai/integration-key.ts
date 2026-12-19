import "server-only";

import { createHash } from "node:crypto";

import { createSupabaseAdmin } from "@/lib/supabase/admin";

export const N8N_KEY = "n8n";

/** The key is long and random, so a plain hash cannot be guessed back. */
export function hashKey(key: string) {
  return createHash("sha256").update(key).digest("hex");
}

/** Whether a request carries n8n's secret key as `Authorization: Bearer`. */
export async function hasN8nKey(request: Request) {
  const key = request.headers.get("authorization")?.match(/^Bearer (\S+)$/)?.[1];
  if (!key) return false;

  const { data, error } = await createSupabaseAdmin()
    .from("integration_keys")
    .update({ last_used_at: new Date().toISOString() })
    .eq("name", N8N_KEY)
    .eq("key_hash", hashKey(key))
    .select("name");
  if (error) throw error;
  return data.length === 1;
}
