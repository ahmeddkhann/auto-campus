import "server-only";

import { generateText, isStepCount, tool } from "ai";
import { z } from "zod";

import {
  PROVIDERS,
  type ModelLevel,
  type ProviderId,
} from "@/lib/ai/catalogue";
import { aiErrorMessage } from "@/lib/ai/errors";
import { createModel } from "@/lib/ai/providers";

const TIMEOUT_MS = 45_000;

/**
 * Checks a key and model with a real tool call. Sends only the fixed text
 * below, never school data, so the admin can use it before AI is switched on.
 *
 * Returns the problem, or null when the model works.
 */
export async function testModel(
  provider: ProviderId,
  level: ModelLevel,
  apiKey: string
): Promise<string | null> {
  let received = "";
  try {
    await generateText({
      model: createModel(provider, level, apiKey),
      prompt: "Call the report_ready tool once with the word BLUE.",
      tools: {
        report_ready: tool({
          description: "Reports that the connection works.",
          inputSchema: z.object({ word: z.string() }),
          execute: async ({ word }) => {
            received = word;
            return "Thank you.";
          },
        }),
      },
      stopWhen: isStepCount(1),
      maxRetries: 1,
      abortSignal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (error) {
    return aiErrorMessage(error, PROVIDERS[provider].label);
  }
  return received.toUpperCase().includes("BLUE")
    ? null
    : "The model answered but did not use the test tool.";
}
