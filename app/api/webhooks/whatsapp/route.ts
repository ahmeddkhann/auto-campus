import { z } from "zod";

import { MAX_QUESTION } from "@/lib/ai/chat-message";
import { handleWebhook, whatsAppNumber } from "@/lib/ai/webhook";
import { answerWhatsApp } from "@/lib/ai/whatsapp";

export const maxDuration = 120;

const input = z.object({
  message_id: z.string().min(1).max(200),
  phone: whatsAppNumber,
  type: z.string().max(50).default("text"),
  message: z
    .string()
    .nullish()
    .transform((text) => (text ?? "").slice(0, MAX_QUESTION)),
});

/** n8n passes on a WhatsApp message and sends back `reply`, unless it is null. */
export async function POST(request: Request) {
  return handleWebhook(request, input, async ({ message_id, phone, type, message }) => {
    const result = await answerWhatsApp({ id: message_id, phone, type, text: message });
    return "busy" in result
      ? Response.json(
          { error: "This message is being answered already. Try again in a moment." },
          { status: 409 }
        )
      : Response.json(result);
  });
}
