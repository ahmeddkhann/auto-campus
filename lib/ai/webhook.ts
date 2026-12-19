import "server-only";

import { z } from "zod";

import { hasN8nKey } from "@/lib/ai/integration-key";

const MAX_BODY = 64 * 1024;

/** WhatsApp gives numbers without the +. Anything else is not a number. */
export const whatsAppNumber = z
  .string()
  .max(50)
  .transform((value) => `+${value.replace(/[\s+().-]/g, "")}`)
  .pipe(z.string().regex(/^\+[1-9][0-9]{7,14}$/, "This is not a phone number."));

/**
 * The frame around every address for n8n: the secret key is checked before
 * anything else is read, and errors never show what went wrong inside.
 */
export async function handleWebhook<S extends z.ZodType>(
  request: Request,
  schema: S,
  work: (input: z.output<S>) => Promise<Response>
) {
  try {
    if (!(await hasN8nKey(request))) {
      return Response.json({ error: "Not allowed." }, { status: 401 });
    }
    const body = await request.text();
    if (body.length > MAX_BODY) {
      return Response.json({ error: "This request is too large." }, { status: 413 });
    }
    let json: unknown;
    try {
      json = JSON.parse(body);
    } catch {
      return Response.json({ error: "Please send JSON." }, { status: 400 });
    }
    const parsed = schema.safeParse(json);
    if (!parsed.success) {
      return Response.json({ error: z.prettifyError(parsed.error) }, { status: 400 });
    }
    return await work(parsed.data);
  } catch (error) {
    console.error("Webhook failed:", error);
    return Response.json({ error: "Something went wrong." }, { status: 500 });
  }
}
