import { z } from "zod";

import { handleWebhook, whatsAppNumber } from "@/lib/ai/webhook";
import { runWebhookTool } from "@/lib/ai/webhook-tools";
import { getAiSettings } from "@/lib/dal/ai";

const input = z.object({
  tool: z.string().min(1).max(100),
  input: z.record(z.string(), z.unknown()).default({}),
  phone: whatsAppNumber.optional(),
});

/** Lets n8n use one of the approved tools (lib/ai/webhook-tools.ts). */
export async function POST(request: Request) {
  return handleWebhook(request, input, async (asked) => {
    if (!(await getAiSettings()).enabled) {
      return Response.json({ error: "AI features are switched off." }, { status: 403 });
    }
    const { allowed, ...result } = await runWebhookTool(asked);
    if (result.ok) return Response.json({ result: result.data });
    return Response.json({ error: result.error }, { status: allowed ? 422 : 403 });
  });
}
