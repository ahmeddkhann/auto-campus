import "server-only";

import {
  convertToModelMessages,
  createUIMessageStream,
  createUIMessageStreamResponse,
  isDataUIPart,
  isStepCount,
  isToolUIPart,
  pruneMessages,
  safeValidateUIMessages,
  smoothStream,
  streamText,
  toUIMessageStream,
  type ToolSet,
} from "ai";
import { z } from "zod";

import { MAX_QUESTION, type ChatMessage } from "@/lib/ai/chat-message";
import { AiError, aiErrorMessage } from "@/lib/ai/errors";
import type { Mask } from "@/lib/ai/mask";
import type { openAi } from "@/lib/ai/open";

const MAX_BODY = 1_000_000;
/** On the public website a visitor could send long invented answers. */
const PUBLIC_LIMITS = { body: 300_000, messages: 10, text: 4_000 };
/** Older messages are left out, so a long chat stays quick and cheap. */
const KEPT_MESSAGES = 20;
const MAX_STEPS = 12;

const dataSchemas = {
  names: z.record(z.string(), z.string()),
  action: z.looseObject({ id: z.uuid() }),
};

/**
 * Reads the chat a browser sent. People can only send text: a file could make
 * the server fetch an address, and a system message could pose as the school.
 * A public chat also leaves out earlier tool results and cuts what costs money.
 */
export async function readChat(
  request: Request,
  { isPublic = false } = {}
): Promise<ChatMessage[]> {
  const body = await request.text();
  if (body.length > (isPublic ? PUBLIC_LIMITS.body : MAX_BODY)) {
    throw new AiError("This chat has become too long. Please start a new one.");
  }
  let messages: unknown;
  try {
    messages = JSON.parse(body).messages;
  } catch {
    throw new AiError("This message could not be read.");
  }
  const result = await safeValidateUIMessages<ChatMessage>({
    messages,
    dataSchemas: dataSchemas as never,
  });
  if (!result.success) throw new AiError("This message could not be read.");

  const chat = result.data
    .filter(({ role }) => role !== "system")
    .map((message) => ({
      ...message,
      parts: message.parts.filter(
        (part) =>
          part.type === "text" ||
          (message.role === "assistant" &&
            (isDataUIPart(part) ||
              (!isPublic && (part.type === "step-start" || isToolUIPart(part)))))
      ),
    }));
  const last = chat.at(-1);
  const question = last?.parts
    .map((part) => (part.type === "text" ? part.text : ""))
    .join("");
  if (last?.role !== "user" || !question?.trim()) {
    throw new AiError("Please write a message.");
  }
  if (question.length > MAX_QUESTION) {
    throw new AiError(`Please use ${MAX_QUESTION} characters or fewer.`);
  }
  if (!isPublic) return chat;
  return chat.slice(-PUBLIC_LIMITS.messages).map((message) => ({
    ...message,
    parts: message.parts.map((part) =>
      part.type === "text"
        ? { ...part, text: part.text.slice(0, PUBLIC_LIMITS.text) }
        : part
    ),
  }));
}

async function forModel(chat: ChatMessage[]) {
  const recent = chat.slice(-KEPT_MESSAGES);
  const start = recent.findIndex(({ role }) => role === "user");
  return pruneMessages({
    messages: await convertToModelMessages(recent.slice(start), {
      ignoreIncompleteToolCalls: true,
    }),
    reasoning: "all",
    // Old lists only cost tokens. The AI can look something up again.
    toolCalls: "before-last-16-messages",
  });
}

/**
 * Answers the last message of a chat, word by word. Real names travel to the
 * browser next to the text, never through the AI.
 */
export async function answerChat({
  chat,
  ai,
  mask,
  tools,
  instructions,
  activeTools,
  actionOf,
  signal,
  close,
}: {
  chat: ChatMessage[];
  ai: Awaited<ReturnType<typeof openAi>>;
  mask: Mask;
  tools: ToolSet;
  instructions: string;
  /** The tools on offer, asked again before each step. */
  activeTools?: () => string[];
  /** The preview a tool result asks to show, if any. */
  actionOf?: (
    output: unknown
  ) => Promise<Extract<ChatMessage["parts"][number], { type: "data-action" }> | null>;
  signal: AbortSignal;
  close: () => Promise<void>;
}) {
  const messages = await forModel(chat);
  const onError = (error: unknown) => aiErrorMessage(error, ai.providerLabel);

  const stream = createUIMessageStream<ChatMessage>({
    onError,
    onEnd: () => void close(),
    execute({ writer }) {
      const watched = Object.fromEntries(
        Object.entries(tools).map(([name, tool]) => [
          name,
          {
            ...tool,
            async execute(input: unknown, options: never) {
              const known = Object.keys(mask.names).length;
              const output = await tool.execute!(input as never, options);
              if (Object.keys(mask.names).length > known) {
                writer.write({ type: "data-names", id: "names", data: { ...mask.names } });
              }
              const action = await actionOf?.(output);
              if (action) writer.write(action);
              return output;
            },
          },
        ])
      ) as ToolSet;

      const result = streamText({
        model: ai.model,
        instructions,
        messages,
        tools: watched,
        stopWhen: isStepCount(MAX_STEPS),
        prepareStep: ({ stepNumber }) => ({
          ...(activeTools && { activeTools: activeTools() }),
          // The last step must be an answer, not one more lookup.
          ...(stepNumber === MAX_STEPS - 1 && { toolChoice: "none" as const }),
        }),
        // Whole words only, so "Student 12" is never shown as "Student 1".
        experimental_transform: smoothStream(),
        maxRetries: 1,
        abortSignal: AbortSignal.any([signal, AbortSignal.timeout(110_000)]),
        onError: () => {}, // Reported once, through the stream below.
      });
      writer.merge(
        toUIMessageStream<ToolSet, ChatMessage>({
          stream: result.stream,
          sendReasoning: false,
          onError,
        })
      );
    },
  });
  return createUIMessageStreamResponse({ stream });
}

/** A refusal the chat can show as it is. */
export function refuseChat(error: unknown) {
  if (error instanceof AiError) return new Response(error.message, { status: 400 });
  console.error("Chat failed:", error);
  return new Response("Something went wrong. Please try again.", { status: 500 });
}
