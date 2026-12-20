import { z } from "zod";

export const studentStatusSchema = z.enum(["active", "inactive", "graduated"]);

export const createStudentSchema = z.object({
  full_name: z.string().min(2).max(100),
  email: z.string().email(),
  roll_number: z.string().min(1).max(50),
  father_name: z.string().max(100).optional().or(z.literal("")),
  mother_name: z.string().max(100).optional().or(z.literal("")),
  date_of_birth: z.string().optional().or(z.literal("")),
  gender: z.string().max(30).optional().or(z.literal("")),
  address: z.string().max(500).optional().or(z.literal("")),
  phone: z.string().max(50).optional().or(z.literal("")),
  section_id: z.string().uuid(),
  status: studentStatusSchema.default("active"),
  vehicle_id: z.string().uuid().optional().or(z.literal("")),
});

export const updateStudentSchema = createStudentSchema.extend({
  id: z.string().uuid(),
});

const several = (what: string) =>
  z
    .array(z.uuid())
    .min(1, `Please tick at least one ${what}.`)
    .max(1000)
    .transform((ids) => [...new Set(ids)]);

export const studentSubjectsSchema = z.object({
  student_ids: several("student"),
  subject_ids: several("subject"),
  change: z.enum(["give", "take"]),
});

/** Accepts spaces, dashes and a leading 00, and keeps +923001234567. */
const internationalPhone = z
  .string()
  .max(50)
  .transform((value) => value.replace(/[\s().-]/g, "").replace(/^00/, "+"))
  .refine((value) => value === "" || /^\+[1-9][0-9]{7,14}$/.test(value), {
    message:
      "Start the guardian's phone with + and the country code, such as +92 300 1234567.",
  });

export const guardianContactSchema = z.object({
  student_id: z.uuid(),
  guardian_email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(
      z.email("Please enter a valid email for the guardian.").or(z.literal(""))
    )
    .optional(),
  email_confirmed: z.boolean().optional(),
  guardian_phone: internationalPhone.optional(),
  phone_confirmed: z.boolean().optional(),
});
