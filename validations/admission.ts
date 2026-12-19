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

/** Admission document upload limits. The bucket `documents` has the same ones. */
export const ADMISSION_DOC_MAX_FILES = 3;
export const ADMISSION_DOC_MAX_BYTES = 10 * 1024 * 1024;
export const ADMISSION_DOC_EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "application/pdf": "pdf",
};
export const ADMISSION_DOC_ACCEPT = Object.keys(ADMISSION_DOC_EXTENSIONS).join(",");

/** What the browser says about a file before it is sent. */
export const chosenDocumentsSchema = z.array(
  z.object({ name: z.string().min(1).max(255), type: z.string(), size: z.number() })
);
export type ChosenDocument = z.infer<typeof chosenDocumentsSchema>[number];

/** A file that waits in the storage. The path is one that our server made. */
export const sentDocumentsSchema = z
  .array(
    z.object({
      path: z
        .string()
        .regex(/^admissions\/waiting\/[0-9a-f]{64}\/[0-9a-f-]{36}\.(jpg|png|webp|pdf)$/),
      name: z.string().min(1).max(255),
    })
  )
  .max(ADMISSION_DOC_MAX_FILES);
export type SentDocument = z.infer<typeof sentDocumentsSchema>[number];

/** Checks count, size and declared type. Returns an error message or null. */
export function checkAdmissionDocuments(files: ChosenDocument[]): string | null {
  if (files.length > ADMISSION_DOC_MAX_FILES) {
    return `You can add at most ${ADMISSION_DOC_MAX_FILES} documents.`;
  }
  for (const file of files) {
    if (!Object.hasOwn(ADMISSION_DOC_EXTENSIONS, file.type)) {
      return `"${file.name}" must be a JPG, PNG, WebP or PDF file.`;
    }
    if (file.size > ADMISSION_DOC_MAX_BYTES) {
      return `"${file.name}" is larger than 10 MB.`;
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
