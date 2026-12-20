import "server-only";

import { APICallError, RetryError, StreamProviderError } from "ai";

/** An error whose message may be shown to the person who asked. */
export class AiError extends Error {
  name = "AiError";
}

function cause(error: unknown): unknown {
  return RetryError.isInstance(error) ? cause(error.lastError) : error;
}

function statusOf(error: unknown) {
  return APICallError.isInstance(error) || StreamProviderError.isInstance(error)
    ? error.statusCode
    : undefined;
}

/**
 * Turns any AI failure into a message for a person. Providers sometimes repeat
 * the request or part of the key in their errors, so that text is never shown
 * or logged.
 */
export function aiErrorMessage(thrown: unknown, provider = "The AI provider") {
  const error = cause(thrown);
  if (error instanceof AiError) return error.message;

  const name = error instanceof Error ? error.name : "Unknown error";
  const status = statusOf(error);
  console.error("AI request failed:", name, status ?? "");

  if (status === 401 || status === 403) {
    return `${provider} did not accept the API key. An admin needs to check it in AI settings.`;
  }
  if (status === 402) {
    return `${provider} says the account has no credit left.`;
  }
  if (status === 404) {
    return `${provider} does not offer this model to your account. Please pick another model in AI settings.`;
  }
  if (status === 413) {
    return `This is too much at once for your ${provider} plan. Try something shorter, or an admin can move to a bigger plan on ${provider}'s website.`;
  }
  if (status === 429) {
    return `${provider} is limiting requests, or the account has no credit left. Please try again in a minute.`;
  }
  if (name === "TimeoutError" || name === "AbortError") {
    return `${provider} took too long to answer. Please try again.`;
  }
  if (status && status >= 500) {
    return `${provider} is having a problem right now. Please try again in a few minutes.`;
  }
  return "The AI could not finish this. Please try again.";
}
