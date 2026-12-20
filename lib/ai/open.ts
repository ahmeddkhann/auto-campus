import "server-only";

import { wrapLanguageModel, type LanguageModelMiddleware } from "ai";

import {
  costOf,
  PROVIDERS,
  type ModelChoice,
  type ProviderId,
} from "@/lib/ai/catalogue";
import { AiError, aiErrorMessage } from "@/lib/ai/errors";
import { decryptKey } from "@/lib/ai/keys";
import { createModel } from "@/lib/ai/providers";
import { getAiSettings, getEncryptedKey, type AiSettings } from "@/lib/dal/ai";
import { createSupabaseAdmin } from "@/lib/supabase/admin";

/** What the AI is used for. Also the name shown under Usage. */
export const AI_FEATURES = {
  admin_chat: "Admin chat",
  teacher_chat: "Teacher chat",
  parent_chat: "Parent chat",
  whatsapp: "WhatsApp",
  reports: "Reports",
  papers: "Tests and papers",
  admission_review: "Admission review",
} as const;
export type AiFeature = keyof typeof AI_FEATURES;

/** Staff are known by their profile, parents and visitors by a hash. */
export type AiCaller = { userId: string } | { visitorHash: string };

const DAY_MS = 24 * 60 * 60 * 1000;

/** The main switch, plus the feature's own switch when it has one. */
export function isFeatureOn(settings: AiSettings, feature: AiFeature) {
  if (!settings.enabled || !settings.provider) return false;
  if (feature === "admin_chat") return settings.adminChat;
  if (feature === "parent_chat") return settings.parentChat;
  if (feature === "whatsapp") return settings.whatsapp;
  return true;
}

/** Says why an AI request failed, with the name of the provider in use. */
export async function explainAiError(error: unknown) {
  const { provider } = await getAiSettings();
  return aiErrorMessage(error, provider ? PROVIDERS[provider].label : undefined);
}

/**
 * The only way for the app to use AI. It checks the switches, the key and the
 * daily limits, and returns a model that records what it uses.
 *
 * Throws an `AiError` with a message for the person when AI may not be used.
 */
export async function openAi(feature: AiFeature, caller: AiCaller) {
  const settings = await getAiSettings();
  const { provider, level } = settings;
  if (!provider || !isFeatureOn(settings, feature)) {
    throw new AiError("This AI feature is switched off.");
  }

  const encrypted = await getEncryptedKey(provider);
  const apiKey = encrypted && decryptKey(provider, encrypted);
  if (!apiKey) {
    throw new AiError(
      "The saved API key cannot be read. An admin needs to enter it again in AI settings."
    );
  }

  const choice = PROVIDERS[provider].models[level];
  const usageId = await reserve(feature, caller, provider, choice, settings);
  return {
    model: wrapLanguageModel({
      model: createModel(provider, level, apiKey),
      middleware: recordUsage(usageId, choice),
    }),
    choice,
    providerLabel: PROVIDERS[provider].label,
    /** Whether this chat may answer from the school's documents. */
    documents: settings.documents,
  };
}

/**
 * Counts the request before it runs. Writing first and counting after means
 * that many requests at the same moment cannot slip past a limit together.
 */
async function reserve(
  feature: AiFeature,
  caller: AiCaller,
  provider: ProviderId,
  choice: ModelChoice,
  { limits }: AiSettings
) {
  const supabase = createSupabaseAdmin();
  const { data: row, error } = await supabase
    .from("ai_usage")
    .insert({
      feature,
      provider,
      model: choice.id,
      ...("userId" in caller
        ? { user_id: caller.userId }
        : { visitor_hash: caller.visitorHash }),
    })
    .select("id")
    .single();
  if (error) throw error;

  const since = new Date(Date.now() - DAY_MS).toISOString();
  const recent = () =>
    supabase
      .from("ai_usage")
      .select("id", { count: "exact", head: true })
      .gte("created_at", since);
  const [own, total] = await Promise.all([
    "userId" in caller
      ? recent().eq("user_id", caller.userId)
      : recent().eq("visitor_hash", caller.visitorHash),
    recent(),
  ]);

  const ownLimit = "userId" in caller ? limits.staff : limits.visitor;
  const problem =
    own.error || total.error || own.count === null || total.count === null
      ? "The AI limits could not be checked. Please try again."
      : own.count > ownLimit
        ? "You have reached today's limit for AI requests. Please try again tomorrow."
        : total.count > limits.total
          ? "The school has reached today's limit for AI requests. Please try again tomorrow."
          : null;
  if (problem) {
    // A refused request must not use up the limit for others.
    await supabase.from("ai_usage").delete().eq("id", row.id);
    throw new AiError(problem);
  }
  return row.id;
}

/** Adds up every call of one request, since using a tool takes several. */
function recordUsage(
  usageId: string,
  choice: ModelChoice
): LanguageModelMiddleware {
  const used = { input: 0, output: 0 };

  async function add(usage: {
    inputTokens: { total: number | undefined };
    outputTokens: { total: number | undefined };
  }) {
    used.input += usage.inputTokens.total ?? 0;
    used.output += usage.outputTokens.total ?? 0;
    const { error } = await createSupabaseAdmin()
      .from("ai_usage")
      .update({
        input_tokens: used.input,
        output_tokens: used.output,
        cost_usd: costOf(choice, used),
      })
      .eq("id", usageId);
    // The answer is still good, so a failed note about its cost is only logged.
    if (error) console.error("Saving AI usage failed:", error.message);
  }

  return {
    specificationVersion: "v4",
    wrapGenerate: async ({ doGenerate }) => {
      const result = await doGenerate();
      await add(result.usage);
      return result;
    },
    wrapStream: async ({ doStream }) => {
      const { stream, ...rest } = await doStream();
      return {
        ...rest,
        stream: stream.pipeThrough(
          new TransformStream({
            async transform(part, controller) {
              if (part.type === "finish") await add(part.usage);
              controller.enqueue(part);
            },
          })
        ),
      };
    },
  };
}
