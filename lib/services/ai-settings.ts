import "server-only";

import { randomBytes } from "node:crypto";

import {
  LEVEL_LABELS,
  MODEL_LEVELS,
  PROVIDERS,
  type ProviderId,
} from "@/lib/ai/catalogue";
import { decryptKey, encryptKey, hasKeysSecret } from "@/lib/ai/keys";
import { hashKey, N8N_KEY } from "@/lib/ai/integration-key";
import { testModel } from "@/lib/ai/test-model";
import { getAiSettings, getEncryptedKey, listSavedKeys } from "@/lib/dal/ai";
import {
  done,
  fail,
  invalid,
  requireRole,
  type Actor,
  type ChangedPage,
} from "@/lib/services/core";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { aiKeySchema, aiProviderSchema, aiSettingsSchema } from "@/validations/ai";

// These are never offered to the AI: it must not change its own limits or keys.

// The switches show and hide things in both areas, so both layouts refresh.
const CHANGED: ChangedPage[] = [{ layout: "/admin" }, { layout: "/" }];

const NO_SECRET =
  "The key cannot be saved yet, because one server setting is missing. Please ask the person who manages this website to add AI_KEYS_SECRET.";

export async function saveAiSettings(actor: Actor, input: unknown) {
  requireRole(actor, "admin");
  const parsed = aiSettingsSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "Invalid AI settings.");
  const values = parsed.data;

  if (values.enabled) {
    if (!values.provider) {
      return fail("Please pick a provider before switching AI on.");
    }
    if (!(await listSavedKeys())[values.provider]) {
      return fail(
        `Please save a ${PROVIDERS[values.provider].label} API key before switching AI on.`
      );
    }
  }

  const { id } = await getAiSettings();
  const payload = {
    enabled: values.enabled,
    chatbot_enabled: values.parentChat,
    admin_chat_enabled: values.adminChat,
    whatsapp_enabled: values.whatsapp,
    provider: values.provider,
    model_level: values.level,
    daily_limit_staff: values.limitStaff,
    daily_limit_visitor: values.limitVisitor,
    daily_limit_total: values.limitTotal,
    updated_at: new Date().toISOString(),
  };
  const table = createSupabaseAdmin().from("ai_settings");
  const { error } = id
    ? await table.update(payload).eq("id", id)
    : await table.insert(payload);
  if (error) {
    console.error("Saving AI settings failed:", error.message);
    return fail("Could not save the AI settings. Please try again.");
  }
  return done(
    values.enabled
      ? "Saved. AI features are on."
      : "Saved. AI features are off and all work is done by hand.",
    CHANGED
  );
}

/** Tries the key first, so a wrong key is never saved. */
export async function saveProviderKey(actor: Actor, input: unknown) {
  requireRole(actor, "admin");
  const parsed = aiKeySchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "Invalid API key.");
  if (!hasKeysSecret()) return fail(NO_SECRET);
  const { provider, key } = parsed.data;

  const problem = await testModel(provider, "basic", key);
  if (problem) return fail(`The key was not saved. ${problem}`);

  const { error } = await createSupabaseAdmin().from("ai_provider_keys").upsert({
    provider,
    encrypted_key: encryptKey(provider, key),
    last_four: key.slice(-4),
    updated_by: actor.userId,
    updated_at: new Date().toISOString(),
  });
  if (error) {
    console.error("Saving an AI key failed:", error.message);
    return fail("Could not save the key. Please try again.");
  }
  return done(`The ${PROVIDERS[provider].label} key works and is saved.`, [
    "/admin/ai",
  ]);
}

/** Removing the key in use also switches AI off. */
export async function removeProviderKey(
  actor: Actor,
  input: { provider: unknown }
) {
  requireRole(actor, "admin");
  const parsed = aiProviderSchema.safeParse(input.provider);
  if (!parsed.success) return invalid(parsed.error, "Invalid provider.");
  const provider = parsed.data;

  const supabase = createSupabaseAdmin();
  const { error } = await supabase
    .from("ai_provider_keys")
    .delete()
    .eq("provider", provider);
  if (error) {
    console.error("Removing an AI key failed:", error.message);
    return fail("Could not remove the key. Please try again.");
  }

  const { label } = PROVIDERS[provider];
  const settings = await getAiSettings();
  if (!settings.enabled || settings.provider !== provider || !settings.id) {
    return done(`The ${label} key is removed.`, CHANGED);
  }
  const { error: offError } = await supabase
    .from("ai_settings")
    .update({ enabled: false, updated_at: new Date().toISOString() })
    .eq("id", settings.id);
  return offError
    ? fail(
        `The ${label} key is removed, but AI features still show as on. Please switch them off.`,
        CHANGED
      )
    : done(`The ${label} key is removed and AI features are off.`, CHANGED);
}

export type ModelTest = { level: string; model: string; problem: string | null };

/** Tries all three models of a provider with its saved key. */
export async function testProvider(actor: Actor, input: { provider: unknown }) {
  requireRole(actor, "admin");
  const parsed = aiProviderSchema.safeParse(input.provider);
  if (!parsed.success) return invalid(parsed.error, "Invalid provider.");
  const provider: ProviderId = parsed.data;
  if (!hasKeysSecret()) return fail(NO_SECRET);

  const encrypted = await getEncryptedKey(provider);
  if (!encrypted) return fail("Please save an API key first.");
  const key = decryptKey(provider, encrypted);
  if (!key) {
    return fail("The saved key cannot be read any more. Please enter it again.");
  }

  const tests: ModelTest[] = await Promise.all(
    MODEL_LEVELS.map(async (level) => ({
      level: LEVEL_LABELS[level],
      model: PROVIDERS[provider].models[level].id,
      problem: await testModel(provider, level, key),
    }))
  );
  const failed = tests.filter((item) => item.problem).length;
  return done(
    failed ? `${failed} of 3 models did not work.` : "All three models work.",
    [],
    tests
  );
}

/**
 * Makes a new secret key for n8n. It is shown once and only its hash is kept.
 * The old key stops working at the same moment.
 */
export async function createN8nKey(actor: Actor) {
  requireRole(actor, "admin");
  const key = `autocampus_${randomBytes(32).toString("hex")}`;
  const { error } = await createSupabaseAdmin().from("integration_keys").upsert({
    name: N8N_KEY,
    key_hash: hashKey(key),
    last_four: key.slice(-4),
    created_by: actor.userId,
    created_at: new Date().toISOString(),
    last_used_at: null,
  });
  if (error) {
    console.error("Saving the n8n key failed:", error.message);
    return fail("Could not create the key. Please try again.");
  }
  return done("The new key is ready. Copy it now, it is not shown again.", ["/admin/ai"], { key });
}

export async function removeN8nKey(actor: Actor) {
  requireRole(actor, "admin");
  const { error } = await createSupabaseAdmin()
    .from("integration_keys")
    .delete()
    .eq("name", N8N_KEY);
  if (error) {
    console.error("Removing the n8n key failed:", error.message);
    return fail("Could not remove the key. Please try again.");
  }
  return done("The key is removed. n8n can no longer reach this app.", ["/admin/ai"]);
}
