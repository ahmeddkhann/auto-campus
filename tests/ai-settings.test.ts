import assert from "node:assert/strict";
import { test } from "node:test";

import { generateText } from "ai";

import { MODEL_LEVELS, PROVIDER_IDS, PROVIDERS } from "@/lib/ai/catalogue";
import { aiErrorMessage } from "@/lib/ai/errors";
import { decryptKey, encryptKey } from "@/lib/ai/keys";
import { AI_FEATURES, openAi, type AiFeature } from "@/lib/ai/open";
import { getUsageThisMonth, listSavedKeys } from "@/lib/dal/ai";
import * as ai from "@/lib/services/ai-settings";
import type { Actor } from "@/lib/services/core";
import { fakeAi } from "@/tests/fake-ai";
import { fakeSupabase, uuid } from "@/tests/fake-supabase";

process.env.AI_KEYS_SECRET = "a-secret-for-tests-only-0123456789abcdef";

const ADMIN: Actor = { role: "admin", userId: uuid(1) };
const KEY = "sk-test-key-1234";
const FORM = {
  enabled: true, parentChat: true, adminChat: true, whatsapp: true,
  provider: "claude", level: "medium", limitStaff: "2", limitVisitor: "1", limitTotal: "3",
};
const usesTool = () => ({ tool: { name: "report_ready", input: { word: "BLUE" } } });

function settingsRow(changes = {}) {
  return {
    id: uuid(5), enabled: true, chatbot_enabled: true, admin_chat_enabled: true,
    whatsapp_enabled: true, provider: "claude", model_level: "medium",
    daily_limit_staff: 2, daily_limit_visitor: 1, daily_limit_total: 3, ...changes,
  };
}

function database(changes = {}, reply: Parameters<typeof fakeAi>[0] = () => ({ text: "Hi" })) {
  const provider = fakeAi(reply);
  const db = fakeSupabase(
    {
      ai_settings: [settingsRow(changes)],
      ai_provider_keys: [
        { provider: "claude", encrypted_key: encryptKey("claude", KEY), last_four: "1234", updated_at: "2026-12-19" },
      ],
      ai_usage: [],
    },
    { unique: { ai_provider_keys: ["provider"] }, other: provider.other }
  );
  return { ...db, ai: provider.requests };
}

test("a saved key opens only with the same secret and provider", () => {
  const sealed = encryptKey("claude", KEY);
  assert.ok(!sealed.includes(KEY));
  assert.notEqual(sealed, encryptKey("claude", KEY));
  assert.equal(decryptKey("claude", sealed), KEY);
  assert.equal(decryptKey("openai", sealed), null);
  assert.equal(decryptKey("claude", sealed.slice(0, -2) + "AA"), null);
  assert.equal(decryptKey("claude", "nonsense"), null);

  const secret = process.env.AI_KEYS_SECRET;
  process.env.AI_KEYS_SECRET = "another-secret-for-tests-0123456789abcdef";
  assert.equal(decryptKey("claude", sealed), null);
  process.env.AI_KEYS_SECRET = "short";
  assert.equal(decryptKey("claude", sealed), null);
  assert.throws(() => encryptKey("claude", KEY));
  process.env.AI_KEYS_SECRET = secret;
});

test("every provider and model gets the right key, model name and privacy options", async () => {
  for (const provider of PROVIDER_IDS) {
    const db = database({}, usesTool);
    const saved = await ai.saveProviderKey(ADMIN, { provider, key: ` ${KEY} ` });
    assert.ok(saved.ok, !saved.ok ? `${provider}: ${saved.error}` : "");
    const result = await ai.testProvider(ADMIN, { provider });
    assert.ok(result.ok);
    assert.deepEqual(result.data.map((item) => item.problem), [null, null, null], provider);

    const [, ...tests] = db.ai;
    assert.ok(db.ai.every((request) => request.key === KEY));
    const expected = MODEL_LEVELS.map((level) => PROVIDERS[provider].models[level].id);
    assert.deepEqual(tests.map((request) => request.body.model).sort(), [...expected].sort());
    for (const { body } of tests) {
      if (provider === "openai" || provider === "grok") assert.equal(body.store, false);
      if (provider === "openrouter") {
        assert.deepEqual(body.provider, { data_collection: "deny", require_parameters: true });
      }
      if (provider === "groq") {
        assert.ok(Number(body.max_tokens ?? body.max_completion_tokens) <= 4000);
      }
      if (provider === "claude") {
        assert.equal(body.fallbacks, body.model === "claude-haiku-5-5" ? undefined : "default");
      }
    }
  }
});

test("a wrong key is refused and never saved, shown or repeated", async () => {
  const db = database({}, () => ({ status: 401 }));
  const before = structuredClone(db.tables.ai_provider_keys);
  const result = await ai.saveProviderKey(ADMIN, { provider: "claude", key: "sk-wrong-key" });
  assert.ok(!result.ok);
  assert.match(result.error, /not saved.*did not accept the API key/);
  assert.ok(!result.error.includes("sk-wrong"));
  assert.deepEqual(db.tables.ai_provider_keys, before);

  for (const key of ["", "short", "has a space in it", "ключ-ключ-ключ"]) {
    assert.equal((await ai.saveProviderKey(ADMIN, { provider: "claude", key })).ok, false);
  }
  assert.equal((await ai.saveProviderKey(ADMIN, { provider: "other", key: KEY })).ok, false);
  assert.equal(db.ai.length, 1);
});

test("only the last four characters of a key leave the server code", async () => {
  const db = database({}, usesTool);
  await ai.saveProviderKey(ADMIN, { provider: "openai", key: KEY });
  assert.equal(db.tables.ai_provider_keys.length, 2);
  assert.ok(!JSON.stringify(db.tables).includes(KEY));
  const saved = await listSavedKeys();
  assert.equal(saved.openai?.lastFour, "1234");
  assert.ok(!JSON.stringify(saved).includes("v1."));
});

test("AI can be switched on only with a provider that has a key", async () => {
  const db = database({ enabled: false });
  assert.equal((await ai.saveAiSettings(ADMIN, { ...FORM, provider: null })).ok, false);
  assert.equal((await ai.saveAiSettings(ADMIN, { ...FORM, provider: "grok" })).ok, false);
  assert.equal((await ai.saveAiSettings(ADMIN, { ...FORM, limitStaff: "-1" })).ok, false);
  assert.equal(db.tables.ai_settings[0].enabled, false);

  assert.ok((await ai.saveAiSettings(ADMIN, { ...FORM, level: "good" })).ok);
  assert.equal(db.tables.ai_settings.length, 1);
  assert.equal(db.tables.ai_settings[0].enabled, true);
  assert.equal(db.tables.ai_settings[0].model_level, "good");
  const { model } = await openAi("reports", { userId: ADMIN.userId });
  await generateText({ model, prompt: "Hello" });
  assert.equal(db.ai[0].body.model, "claude-opus-5-5");
});

test("removing the key in use switches AI off", async () => {
  const db = database();
  assert.ok((await ai.removeProviderKey(ADMIN, { provider: "claude" })).ok);
  assert.equal(db.tables.ai_provider_keys.length, 0);
  assert.equal(db.tables.ai_settings[0].enabled, false);
});

test("a switch that is off blocks its feature before anything is sent", async () => {
  const features = Object.keys(AI_FEATURES) as AiFeature[];
  const blocked = async (changes: object) => {
    const db = database(changes);
    const names: string[] = [];
    for (const feature of features) {
      await openAi(feature, { userId: ADMIN.userId }).catch(() => names.push(feature));
      db.tables.ai_usage.length = 0;
    }
    assert.equal(db.ai.length, 0);
    return names;
  };
  assert.deepEqual(await blocked({ enabled: false }), features);
  assert.deepEqual(await blocked({ provider: null }), features);
  assert.deepEqual(await blocked({ admin_chat_enabled: false }), ["admin_chat"]);
  assert.deepEqual(await blocked({ chatbot_enabled: false }), ["parent_chat"]);
  assert.deepEqual(await blocked({ whatsapp_enabled: false }), ["whatsapp"]);
  assert.deepEqual(await blocked({}), []);
});

test("limits hold per person and for the school, also for requests at the same moment", async () => {
  let db = database();
  const staff = { userId: ADMIN.userId };
  const tries = await Promise.allSettled([1, 2, 3, 4, 5].map(() => openAi("reports", staff)));
  assert.ok(tries.filter((item) => item.status === "fulfilled").length <= 2);

  db = database();
  await openAi("reports", staff);
  await openAi("reports", staff);
  await assert.rejects(openAi("reports", staff), /your|You have reached/);
  assert.equal(db.tables.ai_usage.length, 2);
  await openAi("parent_chat", { visitorHash: "a" });
  await assert.rejects(openAi("parent_chat", { visitorHash: "b" }), /The school has reached/);

  // Yesterday's requests no longer count.
  for (const row of db.tables.ai_usage) row.created_at = "2020-01-01T00:00:00+00:00";
  await openAi("reports", staff);
});

test("a request that cannot be counted is not sent", async () => {
  const db = fakeSupabase(
    {
      ai_settings: [settingsRow()],
      ai_provider_keys: [{ provider: "claude", encrypted_key: encryptKey("claude", KEY) }],
    },
    { failWhen: ({ method }) => (method === "HEAD" ? { message: "no connection" } : undefined) }
  );
  await assert.rejects(openAi("reports", { userId: uuid(1) }), /could not be checked/);
  assert.equal(db.tables.ai_usage.length, 0);
});

test("use is recorded with tokens and cost, without any text", async () => {
  const db = database();
  const { model } = await openAi("reports", { userId: ADMIN.userId });
  await generateText({ model, prompt: "Private question" });
  await generateText({ model, prompt: "Private question" });
  const [row] = db.tables.ai_usage;
  assert.equal(db.tables.ai_usage.length, 1);
  assert.deepEqual([row.input_tokens, row.output_tokens], [2000, 200]);
  assert.equal(row.cost_usd, 0.006);
  assert.ok(!JSON.stringify(row).includes("Private"));
});

test("the monthly total covers more than 1,000 requests", async () => {
  const db = database();
  db.tables.ai_usage = Array.from({ length: 2500 }, (_, n) => ({
    id: uuid(n), feature: n % 2 ? "reports" : "papers", input_tokens: 1, output_tokens: 1,
    cost_usd: 0.01, created_at: new Date().toISOString(),
  }));
  db.tables.ai_usage.push({ id: uuid(9999), feature: "reports", cost_usd: 99, created_at: "2020-01-01T00:00:00Z" });
  const usage = await getUsageThisMonth();
  assert.equal(usage.requests, 2500);
  assert.equal(usage.cost.toFixed(2), "25.00");
  assert.equal(usage.perFeature.length, 2);
});

test("provider failures become plain messages", async () => {
  for (const [status, pattern] of [[401, /API key/], [402, /credit/], [404, /another model/], [429, /limiting/], [529, /problem right now/]] as const) {
    database({}, () => ({ status }));
    const { model } = await openAi("reports", { userId: ADMIN.userId });
    const error = await generateText({ model, prompt: "Hi", maxRetries: 0 }).catch((reason) => reason);
    const message = aiErrorMessage(error, "Claude");
    assert.match(message, pattern);
    assert.ok(!message.includes(KEY));
  }
});
