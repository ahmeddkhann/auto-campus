import { z } from "zod";

export const submitAdmissionSchema = z.object({
  student_name: z.string().trim().min(1, "Please fill in the student's name."),
  father_name: z.string().trim().optional(),
  mother_name: z.string().trim().optional(),
  date_of_birth: z.string().optional(),
  gender: z.string().optional(),
  phone: z.string().trim().optional(),
  email: z.string().trim().email("Please enter a full email address, like name@example.com."),
  address: z.string().trim().optional(),
  class_id: z.string().uuid("Please choose a class."),
  previous_school: z.string().trim().optional(),
});

/** Admission document upload limits (bucket `documents` allows up to 10 MB). */
export const ADMISSION_DOC_MAX_FILES = 3;
export const ADMISSION_DOC_MAX_BYTES = 5 * 1024 * 1024;
export const ADMISSION_DOC_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
] as const;
export const ADMISSION_DOC_ACCEPT = ADMISSION_DOC_TYPES.join(",");

/** Checks count, size and declared type. Returns an error message or null. */
export function checkAdmissionDocuments(files: File[]): string | null {
  if (files.length > ADMISSION_DOC_MAX_FILES) {
    return `You can add at most ${ADMISSION_DOC_MAX_FILES} documents.`;
  }
  for (const file of files) {
    if (!(ADMISSION_DOC_TYPES as readonly string[]).includes(file.type)) {
      return `"${file.name}" must be a JPG, PNG, WebP or PDF file.`;
    }
    if (file.size > ADMISSION_DOC_MAX_BYTES) {
      return `"${file.name}" is larger than 5 MB.`;
    }
  }
  return null;
}

export type AdmissionDocument = {
  path: string;
  name: string;
  type: string;
  size: number;
};

export const approveAdmissionSchema = z.object({
  id: z.string().uuid(),
  section_id: z.string().uuid("Please choose a section."),
  roll_number: z.string().trim().min(1, "Please fill in the roll number."),
});

export const rejectAdmissionSchema = z.object({
  id: z.string().uuid(),
  rejection_reason: z.string().trim().min(1, "Please write the reason."),
});
