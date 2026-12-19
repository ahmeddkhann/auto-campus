import { z } from "zod";

import { MODEL_LEVELS, PROVIDER_IDS } from "@/lib/ai/catalogue";

const limit = (name: string) =>
  z.coerce
    .number({ error: `${name} must be a number.` })
    .int(`${name} must be a whole number.`)
    .min(0, `${name} cannot be below 0.`)
    .max(100_000, `${name} cannot be above 100,000.`);

export const aiProviderSchema = z.enum(PROVIDER_IDS, {
  error: "Please pick a provider.",
});

export const aiSettingsSchema = z.object({
  enabled: z.boolean(),
  parentChat: z.boolean(),
  adminChat: z.boolean(),
  whatsapp: z.boolean(),
  provider: aiProviderSchema.nullable(),
  level: z.enum(MODEL_LEVELS, { error: "Please pick a model." }),
  limitStaff: limit("The staff limit"),
  limitVisitor: limit("The parent limit"),
  limitTotal: limit("The school limit"),
});

export const aiKeySchema = z.object({
  provider: aiProviderSchema,
  key: z
    .string()
    .trim()
    .min(8, "Please paste the whole API key.")
    .max(500, "This API key is too long.")
    // Anything else cannot be sent in a request header.
    .regex(/^[\x21-\x7e]+$/, "The API key contains a space or an unusual character."),
});
