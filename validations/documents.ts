import { z } from "zod";

import { AUDIENCES, DOCUMENT_MAX_BYTES } from "@/lib/documents/limits";

const title = z
  .string()
  .trim()
  .min(2, "Please give the document a title.")
  .max(120, "The title can have 120 characters at most.");
const audience = z.enum(AUDIENCES, { error: "Please choose who the document is for." });
const file = {
  fileName: z.string().trim().min(1).max(255, "The file name is too long."),
  size: z
    .number()
    .int()
    .min(1, "The file is empty.")
    .max(DOCUMENT_MAX_BYTES, "The file must be 20 MB or smaller."),
};

export const newDocumentSchema = z.object({ title, audience, ...file });
/** A teacher has no choice to make: the document is always only for them. */
export const ownDocumentSchema = newDocumentSchema.omit({ audience: true });
export const replaceDocumentSchema = z.object({ id: z.uuid(), ...file });
export const changeDocumentSchema = z.object({ id: z.uuid(), title, audience });
export const documentQuestionSchema = z.object({
  question: z
    .string()
    .trim()
    .min(3, "Please write a question.")
    .max(500, "Please use 500 characters or fewer."),
  audience,
});
