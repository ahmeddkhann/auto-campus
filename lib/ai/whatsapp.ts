import "server-only";

import { createHmac } from "node:crypto";
import { generateText, isStepCount, type ModelMessage } from "ai";

import { aiErrorMessage } from "@/lib/ai/errors";
import { Mask, unmask } from "@/lib/ai/mask";
import { openTools } from "@/lib/ai/mcp";
import { isFeatureOn, openAi } from "@/lib/ai/open";
import { parentRules } from "@/lib/ai/parent-rules";
import { getAiSettings } from "@/lib/dal/ai";
import { listChildrenOfPhone } from "@/lib/dal/students";
import { isDuplicate } from "@/lib/services/core";
import { createSupabaseAdmin } from "@/lib/supabase/admin";

const DAY = 24 * 60 * 60 * 1000;
/** After this long without an answer, a message counts as lost. */
const LOST_AFTER = 3 * 60 * 1000;
const EARLIER_MESSAGES = 10;
/** WhatsApp refuses texts over 4,096 characters. */
const MAX_REPLY = 4_000;

const SORRY =
  "Sorry, I cannot answer right now. Please try again later, or contact the school office.";
const TEXT_ONLY = "Sorry, I can only read text messages. Please write your question.";

/** Kinds of WhatsApp message that a person expects an answer to. */
const UNREADABLE = ["audio", "contacts", "document", "image", "location", "sticker", "video"];

export type WhatsAppMessage = {
  id: string;
  /** As +923001234567. */
  phone: string;
  type: string;
  text: string;
};

/** `busy` means the same message is being answered at this moment. */
export type WhatsAppReply = { reply: string | null } | { busy: true };

const table = () => createSupabaseAdmin().from("whatsapp_messages");

/**
 * Answers one WhatsApp message that n8n passed on. The number decides which
 * students the AI can see. n8n and the sender cannot name one.
 */
export async function answerWhatsApp(
  message: WhatsAppMessage
): Promise<WhatsAppReply> {
  if (!isFeatureOn(await getAiSettings(), "whatsapp")) return { reply: null };
  if (message.type !== "text" || !message.text.trim()) {
    return { reply: UNREADABLE.includes(message.type) ? TEXT_ONLY : null };
  }

  const { error: oldError } = await table()
    .delete()
    .lt("created_at", new Date(Date.now() - DAY).toISOString());
  if (oldError) console.error("Deleting old messages failed:", oldError.message);

  const earlier = await claim(message);
  if (earlier) return earlier;

  let reply: string;
  try {
    reply = (await write(message)) || SORRY;
  } catch (error) {
    // The reason is for the admin, so it is logged and not sent to a parent.
    console.error("A WhatsApp message got no answer:", aiErrorMessage(error));
    reply = SORRY;
  }
  const { error } = await table()
    .update({ answer: reply })
    .eq("message_id", message.id);
  if (error) console.error("Saving a WhatsApp answer failed:", error.message);
  return { reply };
}

/** Makes sure a message is answered once. Returns what to say when it already was. */
async function claim({ id, phone, text }: WhatsAppMessage): Promise<WhatsAppReply | null> {
  const { error } = await table().insert({ message_id: id, phone, message: text });
  if (!error) return null;
  if (!isDuplicate(error)) throw error;

  const { data: row, error: loadError } = await table()
    .select("phone, answer, created_at")
    .eq("message_id", id)
    .maybeSingle();
  if (loadError) throw loadError;
  // An answer only goes to the number that asked.
  if (!row || row.phone !== phone) return { reply: null };
  if (row.answer) return { reply: row.answer };
  if (Date.now() - new Date(row.created_at).getTime() < LOST_AFTER) return { busy: true };

  // The first try was cut off. Only one request may take over.
  const { data: taken, error: takeError } = await table()
    .update({ created_at: new Date().toISOString() })
    .eq("message_id", id)
    .eq("created_at", row.created_at)
    .is("answer", null)
    .select("message_id");
  if (takeError) throw takeError;
  return taken.length ? null : { busy: true };
}

async function write({ id, phone, text }: WhatsAppMessage) {
  const ai = await openAi("whatsapp", { visitorHash: hashPhone(phone) });
  const [children, history] = await Promise.all([
    listChildrenOfPhone(phone),
    earlierMessages(phone, id),
  ]);

  // The children get their labels first, so earlier answers can be masked too.
  const mask = new Mask();
  mask.hide(children.map(({ full_name }) => ({ child: full_name })));
  const messages: ModelMessage[] = history.flatMap((row) => [
    { role: "user" as const, content: mask.hideText(row.message) },
    { role: "assistant" as const, content: mask.hideText(row.answer) },
  ]);

  const { tools, close } = await openTools(
    children.length > 0
      ? { role: "parent", studentIds: children.map((child) => child.id) }
      : { role: "visitor" },
    { mask, documents: ai.documents }
  );
  const result = await generateText({
    model: ai.model,
    instructions: parentRules({
      documents: ai.documents,
      children: children.length,
      howToVerify:
        "the school office has to confirm this WhatsApp number as the guardian's first, so please contact the office.",
    }),
    messages: [...messages, { role: "user", content: text }],
    tools,
    stopWhen: isStepCount(8),
    maxRetries: 1,
    abortSignal: AbortSignal.timeout(90_000),
  }).finally(close);
  return unmask(result.text.trim(), mask.names).slice(0, MAX_REPLY);
}

async function earlierMessages(phone: string, currentId: string) {
  const { data, error } = await table()
    .select("message_id, message, answer")
    .eq("phone", phone)
    .gte("created_at", new Date(Date.now() - DAY).toISOString())
    .order("created_at", { ascending: false })
    .limit(EARLIER_MESSAGES + 1);
  if (error) throw error;
  return data
    .flatMap(({ message_id, message, answer }) =>
      message_id !== currentId && answer ? [{ message, answer }] : []
    )
    .reverse();
}

/** The daily limit needs to tell people apart, not to know their number. */
function hashPhone(phone: string) {
  return createHmac("sha256", process.env.SESSION_SECRET ?? "")
    .update(`phone:${phone}`)
    .digest("hex");
}
