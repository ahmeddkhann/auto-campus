import "server-only";

import { syncStudentSubjectsFromSection } from "@/lib/dal/sections";
import {
  done,
  fail,
  invalid,
  requireRole,
  type Actor,
} from "@/lib/services/core";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { contentMatchesType } from "@/lib/utils/file-type";
import {
  approveAdmissionSchema,
  checkAdmissionDocuments,
  rejectAdmissionSchema,
  submitAdmissionSchema,
  type AdmissionDocument,
} from "@/validations/admission";
import { plainError } from "@/lib/utils/plain-messages";

const DOCUMENTS_BUCKET = "documents";

function safeFileName(name: string) {
  const cleaned = name.replace(/[^a-zA-Z0-9._-]+/g, "_").slice(-80);
  return cleaned || "document";
}

/** Public: anyone may apply, so there is no actor. */
export async function submitAdmission(input: unknown, files: File[]) {
  const parsed = submitAdmissionSchema.safeParse(input);
  if (!parsed.success) {
    return invalid(parsed.error, "Invalid application data.");
  }

  const fileError = checkAdmissionDocuments(files);
  if (fileError) return fail(fileError);
  for (const file of files) {
    if (!(await contentMatchesType(file))) {
      return fail(`"${file.name}" could not be opened. Please choose a JPG, PNG, WebP or PDF file.`);
    }
  }

  const admin = createSupabaseAdmin();
  const { data: created, error } = await admin
    .from("admissions")
    .insert({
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
    })
    .select("id")
    .single();
  if (error || !created) {
    return fail(error ? plainError(error) : "Could not submit application.");
  }

  if (files.length > 0) {
    const documents: AdmissionDocument[] = [];
    let uploadError: string | null = null;

    for (const [index, file] of files.entries()) {
      const path = `admissions/${created.id}/${index + 1}-${safeFileName(file.name)}`;
      const { error: putError } = await admin.storage
        .from(DOCUMENTS_BUCKET)
        .upload(path, file, { contentType: file.type });
      if (putError) {
        uploadError = putError.message;
        break;
      }
      documents.push({ path, name: file.name, type: file.type, size: file.size });
    }

    if (!uploadError) {
      const { error: docsError } = await admin
        .from("admissions")
        .update({ documents })
        .eq("id", created.id);
      if (docsError) uploadError = docsError.message;
    }

    if (uploadError) {
      // Roll back so a half-saved application is never left behind.
      if (documents.length > 0) {
        await admin.storage
          .from(DOCUMENTS_BUCKET)
          .remove(documents.map((d) => d.path));
      }
      await admin.from("admissions").delete().eq("id", created.id);
      console.error("Admission document upload failed:", uploadError);
      return fail("Could not upload your documents. Please try again.");
    }
  }

  return done(
    "Application submitted. The school office will review it shortly.",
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
