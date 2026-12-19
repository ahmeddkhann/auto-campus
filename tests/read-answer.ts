import assert from "node:assert/strict";

import { parseJsonEventStream, readUIMessageStream, uiMessageChunkSchema, type UIMessageChunk } from "ai";

import type { ChatMessage } from "@/lib/ai/chat-message";

export const ask = (text: string): ChatMessage => ({ id: `u-${text}`, role: "user", parts: [{ type: "text", text }] });

/** Puts a streamed answer together, like the browser does. */
export async function readAnswer(response: Response) {
  assert.equal(response.status, 200);
  const errors: string[] = [];
  const chunks = parseJsonEventStream({ stream: response.body!, schema: uiMessageChunkSchema }).pipeThrough(
    new TransformStream({
      transform(part, controller) {
        assert.ok(part.success);
        const chunk = part.value as UIMessageChunk;
        if (chunk.type === "error") errors.push(chunk.errorText);
        else controller.enqueue(chunk);
      },
    })
  );
  let message: ChatMessage | undefined;
  for await (const next of readUIMessageStream<ChatMessage>({ stream: chunks as never })) message = next;
  const parts = message?.parts ?? [];
  return {
    message: message!, errors,
    text: parts.map((part) => (part.type === "text" ? part.text : "")).join(""),
    actions: parts.flatMap((part) => (part.type === "data-action" ? [part.data] : [])),
    names: Object.assign({}, ...parts.map((part) => (part.type === "data-names" ? part.data : {}))) as Record<string, string>,
  };
}
