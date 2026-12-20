import "server-only";

import { createAnthropic } from "@ai-sdk/anthropic";
import { createDeepSeek } from "@ai-sdk/deepseek";
import { createGroq } from "@ai-sdk/groq";
import { createOpenAI } from "@ai-sdk/openai";
import { createXai } from "@ai-sdk/xai";
import { createOpenRouter } from "@openrouter/ai-sdk-provider";
import { defaultSettingsMiddleware, wrapLanguageModel } from "ai";

import {
  PROVIDERS,
  type ModelLevel,
  type ProviderId,
} from "@/lib/ai/catalogue";

/** Room for thinking as well as the answer. Callers may ask for more. */
const MAX_OUTPUT_TOKENS = 8_000;
/** Groq counts this room as used, and its free plan has 8,000 a minute. */
const GROQ_OUTPUT_TOKENS = 4_000;

type DefaultSettings = Parameters<
  typeof defaultSettingsMiddleware
>[0]["settings"];

/**
 * The model behind a provider and level. This is the only file that knows how
 * the providers differ; the rest of the app just uses the model it returns.
 */
export function createModel(
  provider: ProviderId,
  level: ModelLevel,
  apiKey: string
) {
  const { id, reasoning } = PROVIDERS[provider].models[level];
  const settings: DefaultSettings = {
    maxOutputTokens: provider === "groq" ? GROQ_OUTPUT_TOKENS : MAX_OUTPUT_TOKENS,
    ...(reasoning && { reasoning }),
  };

  const wrap = (
    model: Parameters<typeof wrapLanguageModel>[0]["model"],
    providerOptions?: DefaultSettings["providerOptions"]
  ) =>
    wrapLanguageModel({
      model,
      middleware: defaultSettingsMiddleware({
        settings: { ...settings, providerOptions },
      }),
    });

  switch (provider) {
    case "claude":
      return wrap(
        createAnthropic({ apiKey })(id),
        // When a safety check stops an answer by mistake, Claude tries again
        // with another Claude model. Haiku does not offer this.
        level === "basic"
          ? undefined
          : {
              anthropic: {
                fallbacks: "default",
                // The admin chat adds tools while it works. Without this,
                // Claude refuses its own earlier thoughts after such a change.
                thinking: { blockBinding: { prefixMismatchBehavior: "drop_block" } },
              },
            }
      );
    case "openai":
      // `store: false` asks OpenAI not to keep the conversation.
      return wrap(createOpenAI({ apiKey })(id), { openai: { store: false } });
    case "grok":
      return wrap(createXai({ apiKey })(id), { xai: { store: false } });
    case "deepseek":
      return wrap(createDeepSeek({ apiKey })(id));
    case "openrouter":
      return wrap(
        createOpenRouter({ apiKey })(id, {
          provider: { data_collection: "deny", require_parameters: true },
        })
      );
    case "groq":
      return wrap(createGroq({ apiKey })(id));
  }
}
