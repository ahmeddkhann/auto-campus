import "server-only";

import { syncStudentSubjectsFromSection } from "@/lib/dal/sections";
import {
  done,
  fail,
  invalid,
  requireRole,
  type Actor,
} from "@/lib/services/core";
import {
  createAdmissionUploads,
  hasTooManyWaiting,
  removeAdmissionFiles,
  takeAdmissionFiles,
} from "@/lib/storage/admission-files";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { contentMatchesType } from "@/lib/utils/file-type";
import {
  approveAdmissionSchema,
  checkAdmissionDocuments,
  chosenDocumentsSchema,
  rejectAdmissionSchema,
  sentDocumentsSchema,
  submitAdmissionSchema,
} from "@/validations/admission";
import { plainError } from "@/lib/utils/plain-messages";

const UPLOAD_FAILED = "Could not upload your documents. Please try again.";

/**
 * Public: anyone may apply, so there is no actor. Checks the application before
 * any file is sent, and gives one upload address for each file.
 */
export async function startAdmissionUpload(
  input: unknown,
  chosen: unknown,
  visitorHash: string
) {
  const parsed = submitAdmissionSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "Invalid application data.");
  const files = chosenDocumentsSchema.safeParse(chosen);
  if (!files.success) return fail(UPLOAD_FAILED);
  const fileError = checkAdmissionDocuments(files.data);
  if (fileError) return fail(fileError);

  try {
    if (await hasTooManyWaiting(visitorHash)) {
      return fail("You sent too many files. Please try again in an hour.");
    }
    const types = files.data.map((file) => file.type);
    return done("", [], await createAdmissionUploads(visitorHash, types));
  } catch (error) {
    console.error("Admission upload address failed:", error);
    return fail(UPLOAD_FAILED);
  }
}

/** Public: anyone may apply, so there is no actor. The files were sent before. */
export async function submitAdmission(input: unknown, sentFiles: unknown) {
  const parsed = submitAdmissionSchema.safeParse(input);
  if (!parsed.success) {
    return invalid(parsed.error, "Invalid application data.");
  }
  const sent = sentDocumentsSchema.safeParse(sentFiles);
  if (!sent.success) return fail(UPLOAD_FAILED);

  const id = crypto.randomUUID();
  const taken = await takeAdmissionFiles(id, sent.data);
  if (!taken) return fail(UPLOAD_FAILED);

  const documents = taken.map(({ document }) => document);
  const refuse = async (message: string) => {
    await removeAdmissionFiles(documents.map(({ path }) => path));
    return fail(message);
  };

  // The browser can say anything, so the files themselves are checked.
  const files = taken.map(({ file }) => file);
  const fileError = checkAdmissionDocuments(files);
  if (fileError) return refuse(fileError);
  for (const file of files) {
    if (!(await contentMatchesType(file))) {
      return refuse(`"${file.name}" could not be opened. Please choose a JPG, PNG, WebP or PDF file.`);
    }
  }

  const { error } = await createSupabaseAdmin()
    .from("admissions")
    .insert({
      id,
      student_name: parsed.data.student_name,
      father_name: parsed.data.father_name || null,
      mother_name: parsed.data.mother_name || null,
      date_of_birth: parsed.data.date_of_birth || null,
      gender: parsed.data.gender || null,
      phone: parsed.data.phone || null,
      email: parsed.data.email.toLowerCase(),
      address: parsed.data.address || null,
      class_id: parsed.data.class_id,
      previous_school: parsed.data.previous_school || null,
      status: "pending",
      ...(documents.length > 0 && { documents }),
    });
  if (error) return refuse(plainError(error));

  return done(
    "Application sent. The school office will look at it soon.",
    []
  );
}

/** Creates the student and marks the application approved. */
export async function approveAdmission(actor: Actor, input: unknown) {
  requireRole(actor, "admin");
  const parsed = approveAdmissionSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "Invalid approval data.");

  const { id, section_id, roll_number } = parsed.data;
  const admin = createSupabaseAdmin();
  const { data: admission, error: loadError } = await admin
    .from("admissions")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (loadError || !admission) {
    return fail(loadError ? plainError(loadError) : "Admission not found.");
  }
  if (admission.status !== "pending") {
    return fail("This application already has a decision.");
  }

  const { data: section, error: sectionError } = await admin
    .from("sections")
    .select("id, class_id")
    .eq("id", section_id)
    .maybeSingle();
  if (sectionError || !section) return fail("Section not found.");
  if (section.class_id !== admission.class_id) {
    return fail("Please choose a section of the class the student applied for.");
  }

  // Claimed before the student is created, so two clicks cannot make two.
  const { data: claimed, error: claimError } = await admin
    .from("admissions")
    .update({
      status: "approved",
      reviewed_by: actor.userId,
      reviewed_at: new Date().toISOString(),
    })
    .eq("id", id)
    .eq("status", "pending")
    .select("id");
  if (claimError) return fail(plainError(claimError));
  if (claimed.length === 0) {
    return fail("This application already has a decision.");
  }

  const { data: student, error: studentError } = await admin
    .from("students")
    .insert({
      full_name: admission.student_name,
      email: admission.email?.toLowerCase() || null,
      roll_number,
      father_name: admission.father_name,
      mother_name: admission.mother_name,
      date_of_birth: admission.date_of_birth,
      gender: admission.gender,
      address: admission.address,
      phone: admission.phone,
      section_id,
      status: "active",
    })
    .select("id")
    .single();
  if (studentError || !student) {
    const { error: undoError } = await admin
      .from("admissions")
      .update({ status: "pending", reviewed_by: null, reviewed_at: null })
      .eq("id", id);
    if (undoError) {
      console.error("Reopening an admission failed:", undoError.message);
    }
    return fail(studentError ? plainError(studentError) : "Could not create student.");
  }

  try {
    await syncStudentSubjectsFromSection(student.id, section_id);
  } catch (syncError) {
    console.error(syncError);
  }

  return done(
    "Application approved.",
    ["/admin/admissions", `/admin/admissions/${id}`, "/admin/students"],
    { studentId: student.id }
  );
}

export async function rejectAdmission(actor: Actor, input: unknown) {
  requireRole(actor, "admin");
  const parsed = rejectAdmissionSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "Invalid rejection data.");

  const { id, rejection_reason } = parsed.data;
  const admin = createSupabaseAdmin();
  const { data: admission, error: loadError } = await admin
    .from("admissions")
    .select("id, status")
    .eq("id", id)
    .maybeSingle();
  if (loadError || !admission) {
    return fail(loadError ? plainError(loadError) : "Admission not found.");
  }
  if (admission.status !== "pending") {
    return fail("This application already has a decision.");
  }

  const { data: rejected, error } = await admin
    .from("admissions")
    .update({
      status: "rejected",
      rejection_reason,
      reviewed_by: actor.userId,
      reviewed_at: new Date().toISOString(),
    })
    .eq("id", id)
    .eq("status", "pending")
    .select("id");
  if (error) return fail(plainError(error));
  if (rejected.length === 0) {
    return fail("This application already has a decision.");
  }

  return done("Application rejected.", [
    "/admin/admissions",
    `/admin/admissions/${id}`,
  ]);
}
