import { z } from "zod";

export const sectionSchema = z.object({
  class_id: z.string().uuid(),
  name: z.string().min(1).max(20),
});

export const sectionUpdateSchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1).max(20),
});

const age = z
  .number({ error: "Ages must be whole numbers" })
  .int("Ages must be whole numbers")
  .min(1, "Ages must be 1 to 30")
  .max(30, "Ages must be 1 to 30");

/** What is left out stays as it is. Null removes the rule. */
export const admissionRulesSchema = z
  .object({
    class_id: z.uuid(),
    min_age: age.nullable().optional(),
    max_age: age.nullable().optional(),
    sections: z
      .array(
        z.object({
          section_id: z.uuid(),
          capacity: z
            .number({ error: "Places must be a whole number" })
            .int("Places must be a whole number")
            .min(1, "A section needs at least 1 place")
            .max(1000, "A section can have 1,000 places at most")
            .nullable(),
        })
      )
      .optional(),
  })
  .refine(({ min_age, max_age }) => !min_age || !max_age || min_age <= max_age, {
    message: "The youngest age is above the oldest",
  });
