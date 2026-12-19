import type { UIMessage } from "ai";

import type { ActionView } from "@/lib/ai/action-view";
import type { MaskNames } from "@/lib/ai/mask";

/**
 * A chat message. Besides text it can carry what the AI itself never gets:
 * the real names behind its labels, and previews to confirm.
 */
export type ChatMessage = UIMessage<
  unknown,
  { names: MaskNames; action: ActionView }
>;

/** Longest question a person can send. */
export const MAX_QUESTION = 2_000;

/** The real names of the whole chat, newest last. */
export function namesIn(messages: ChatMessage[]): MaskNames {
  const names: MaskNames = {};
  for (const { parts } of messages) {
    for (const part of parts) {
      if (part.type === "data-names") Object.assign(names, part.data);
    }
  }
  return names;
}

export function actionsIn(messages: ChatMessage[]) {
  return messages.flatMap(({ parts }) =>
    parts.flatMap((part) => (part.type === "data-action" ? [part.data.id] : []))
  );
}
