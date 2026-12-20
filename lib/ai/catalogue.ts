/**
 * The AI providers and models the admin can pick from. To add or replace a
 * model, change it here. This file holds no secrets, so screens may use it.
 *
 * Model names and prices were checked on Dec 19, 2026 (Groq on Dec 21). Prices are US dollars
 * per million tokens and are used only for the estimate on the settings page.
 */
export const PROVIDER_IDS = [
  "claude",
  "openai",
  "grok",
  "deepseek",
  "openrouter",
  "groq",
] as const;
export type ProviderId = (typeof PROVIDER_IDS)[number];

export const MODEL_LEVELS = ["basic", "medium", "good"] as const;
export type ModelLevel = (typeof MODEL_LEVELS)[number];

export const LEVEL_LABELS: Record<ModelLevel, string> = {
  basic: "Basic",
  medium: "Medium",
  good: "Good",
};

export type ModelChoice = {
  id: string;
  price: { input: number; output: number };
  /** Files the model can read, besides text. */
  reads: ("image" | "pdf")[];
  /** How long the model thinks. Left out when its own default is right. */
  reasoning?: "none" | "low" | "medium" | "high";
};

export type ProviderInfo = {
  label: string;
  /** Where the admin creates a key. */
  keysUrl: string;
  /** Shown when the provider is picked. */
  note?: string;
  models: Record<ModelLevel, ModelChoice>;
};

export const PROVIDERS: Record<ProviderId, ProviderInfo> = {
  claude: {
    label: "Claude",
    keysUrl: "https://platform.claude.com/settings/keys",
    models: {
      basic: {
        id: "claude-haiku-5-5",
        price: { input: 0.1, output: 0.5 },
        reads: ["image", "pdf"],
      },
      medium: {
        id: "claude-sonnet-5-5",
        price: { input: 2, output: 10 },
        reads: ["image", "pdf"],
        reasoning: "medium",
      },
      good: {
        id: "claude-opus-5-5",
        price: { input: 4, output: 20 },
        reads: ["image", "pdf"],
        reasoning: "medium",
      },
    },
  },
  openai: {
    label: "OpenAI",
    keysUrl: "https://platform.openai.com/api-keys",
    models: {
      basic: {
        id: "gpt-6-luna",
        price: { input: 0.1, output: 0.5 },
        reads: ["image", "pdf"],
      },
      medium: {
        id: "gpt-6.1-terra",
        price: { input: 1, output: 5 },
        reads: ["image", "pdf"],
      },
      good: {
        id: "gpt-6.2-sol",
        price: { input: 2, output: 10 },
        reads: ["image", "pdf"],
      },
    },
  },
  grok: {
    label: "Grok",
    keysUrl: "https://console.x.ai",
    models: {
      basic: {
        id: "grok-4.3",
        price: { input: 1.25, output: 2.5 },
        reads: ["image"],
      },
      medium: {
        id: "grok-4.5",
        price: { input: 2, output: 6 },
        reads: ["image"],
      },
      good: {
        id: "grok-4.7",
        price: { input: 2, output: 6 },
        reads: ["image"],
      },
    },
  },
  deepseek: {
    label: "DeepSeek",
    keysUrl: "https://platform.deepseek.com/api_keys",
    note: "DeepSeek is a company in China. Check that your school may send student data there. It charges double at busy hours.",
    models: {
      basic: {
        id: "deepseek-flash",
        price: { input: 0.15, output: 0.6 },
        reads: ["image"],
        reasoning: "none",
      },
      // DeepSeek has two models, so this is the first one, thinking longer.
      medium: {
        id: "deepseek-flash",
        price: { input: 0.15, output: 0.6 },
        reads: ["image"],
        reasoning: "high",
      },
      good: {
        id: "deepseek-v4-pro",
        price: { input: 0.66, output: 1.98 },
        reads: [],
        reasoning: "high",
      },
    },
  },
  openrouter: {
    label: "OpenRouter",
    keysUrl: "https://openrouter.ai/settings/keys",
    note: "OpenRouter passes each request on to another company. The app asks it to use only companies that do not collect the data.",
    models: {
      basic: {
        id: "qwen/qwen3.8-flash",
        price: { input: 0.15, output: 0.47 },
        reads: ["image"],
      },
      medium: {
        id: "google/gemini-4-hydrogen",
        price: { input: 1.5, output: 7.5 },
        reads: ["image", "pdf"],
      },
      good: {
        id: "google/gemini-4-carbon",
        price: { input: 4, output: 20 },
        reads: ["image", "pdf"],
      },
    },
  },
  // Not the same company as Grok.
  groq: {
    label: "Groq",
    keysUrl: "https://console.groq.com/keys",
    note: "Groq is not Grok: it is another company, which runs open models very fast. Its free plan is small, so longer chats, reports and papers may need a paid plan.",
    models: {
      basic: {
        id: "openai/gpt-oss-20b",
        price: { input: 0.17, output: 0.36 },
        reads: [],
      },
      medium: {
        id: "openai/gpt-oss-120b",
        price: { input: 0.33, output: 0.71 },
        reads: [],
        reasoning: "medium",
      },
      // The strongest model Groq does not call a preview, thinking longer.
      good: {
        id: "openai/gpt-oss-120b",
        price: { input: 0.33, output: 0.71 },
        reads: [],
        reasoning: "high",
      },
    },
  },
};

export function isProviderId(value: unknown): value is ProviderId {
  return PROVIDER_IDS.includes(value as ProviderId);
}

export function isModelLevel(value: unknown): value is ModelLevel {
  return MODEL_LEVELS.includes(value as ModelLevel);
}

/** Estimated cost in US dollars. */
export function costOf(
  { price }: ModelChoice,
  tokens: { input: number; output: number }
) {
  return (tokens.input * price.input + tokens.output * price.output) / 1e6;
}
