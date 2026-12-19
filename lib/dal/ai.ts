import "server-only";

import { cacheLife, cacheTag } from "next/cache";

import {
  isModelLevel,
  isProviderId,
  type ModelLevel,
  type ProviderId,
} from "@/lib/ai/catalogue";
import { N8N_KEY } from "@/lib/ai/integration-key";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { allRows } from "@/lib/supabase/all-rows";

export type AiSettings = {
  /** Null until the settings are saved for the first time. */
  id: string | null;
  enabled: boolean;
  parentChat: boolean;
  adminChat: boolean;
  whatsapp: boolean;
  /** Whether the chats may answer from the school's documents. */
  documents: boolean;
  provider: ProviderId | null;
  level: ModelLevel;
  limits: { staff: number; visitor: number; total: number };
};

/** Never cached: switching AI off must work at once. */
export async function getAiSettings(): Promise<AiSettings> {
  const { data: row, error } = await createSupabaseAdmin()
    .from("ai_settings")
    .select("*")
    .limit(1)
    .maybeSingle();
  if (error) throw error;

  return {
    id: row?.id ?? null,
    enabled: row?.enabled ?? false,
    parentChat: row?.chatbot_enabled ?? false,
    adminChat: row?.admin_chat_enabled ?? false,
    whatsapp: row?.whatsapp_enabled ?? false,
    documents: row?.documents_enabled ?? false,
    provider: isProviderId(row?.provider) ? row.provider : null,
    level: isModelLevel(row?.model_level) ? row.model_level : "medium",
    limits: {
      staff: row?.daily_limit_staff ?? 200,
      visitor: row?.daily_limit_visitor ?? 30,
      total: row?.daily_limit_total ?? 1000,
    },
  };
}

/** Which providers have a key, with its last 4 characters. Never the key. */
export async function listSavedKeys() {
  const { data, error } = await createSupabaseAdmin()
    .from("ai_provider_keys")
    .select("provider, last_four, updated_at");
  if (error) throw error;
  return Object.fromEntries(
    data.map((row) => [
      row.provider,
      { lastFour: row.last_four, updatedAt: row.updated_at },
    ])
  ) as Partial<Record<ProviderId, { lastFour: string; updatedAt: string }>>;
}

export async function getEncryptedKey(provider: ProviderId) {
  const { data, error } = await createSupabaseAdmin()
    .from("ai_provider_keys")
    .select("encrypted_key")
    .eq("provider", provider)
    .maybeSingle();
  if (error) throw error;
  return data?.encrypted_key ?? null;
}

/** Use since the first of this month, in total and per feature. */
export async function getUsageThisMonth(now = new Date()) {
  const start = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
  const supabase = createSupabaseAdmin();
  const rows = await allRows((from, to) =>
    supabase
      .from("ai_usage")
      .select("feature, input_tokens, output_tokens, cost_usd")
      .gte("created_at", start)
      .order("created_at")
      .order("id")
      .range(from, to)
  );

  const features = new Map<
    string,
    { feature: string; requests: number; tokens: number; cost: number }
  >();
  for (const row of rows) {
    const entry = features.get(row.feature) ?? {
      feature: row.feature,
      requests: 0,
      tokens: 0,
      cost: 0,
    };
    entry.requests += 1;
    entry.tokens += row.input_tokens + row.output_tokens;
    entry.cost += Number(row.cost_usd);
    features.set(row.feature, entry);
  }
  const perFeature = [...features.values()].sort((a, b) => b.cost - a.cost);
  return {
    perFeature,
    requests: rows.length,
    cost: perFeature.reduce((sum, entry) => sum + entry.cost, 0),
  };
}

/** The newest actions the AI asked for, with who asked and who decided. */
export async function listAiActions() {
  const { data, error } = await createSupabaseAdmin()
    .from("ai_actions")
    .select(
      `id, tool, preview, source, status, result, error, requested_by,
      created_at, expires_at, finished_at,
      requester:profiles!ai_actions_requested_by_fkey(full_name),
      decider:profiles!ai_actions_confirmed_by_fkey(full_name)`
    )
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) throw error;
  return data;
}

/** Previews and outcomes for the chat. Only the admin's own actions. */
export async function getOwnActions(userId: string, ids: string[]) {
  if (ids.length === 0) return [];
  const { data, error } = await createSupabaseAdmin()
    .from("ai_actions")
    .select("id, tool, preview, status, result, error, expires_at")
    .eq("requested_by", userId)
    .in("id", ids);
  if (error) throw error;
  return data;
}

/** What may be shown of n8n's key. The key itself is never stored. */
export async function getN8nKey() {
  const { data, error } = await createSupabaseAdmin()
    .from("integration_keys")
    .select("last_four, created_at, last_used_at")
    .eq("name", N8N_KEY)
    .maybeSingle();
  if (error) throw error;
  return data;
}

/** Cleared by every action that saves the AI settings. */
export const AI_SETTINGS_TAG = "ai-settings";

/** Cached, so the public pages stay as fast as they were. */
export async function isParentChatOn() {
  "use cache";
  cacheTag(AI_SETTINGS_TAG);
  cacheLife("hours");

  const { enabled, parentChat, provider } = await getAiSettings();
  return enabled && parentChat && provider !== null;
}

/** Roll numbers that several active students share. They cannot use the chat. */
export async function listSharedRollNumbers() {
  const rows = await allRows((from, to) =>
    createSupabaseAdmin()
      .from("students")
      .select("roll_number")
      .eq("status", "active")
      .order("roll_number")
      .order("id")
      .range(from, to)
  );
  const shared = rows.filter(
    (row, index) => index > 0 && rows[index - 1].roll_number === row.roll_number
  );
  return [...new Set(shared.map((row) => row.roll_number))];
}
