"use server";

import { redirect } from "next/navigation";

import { getVisitorHash } from "@/lib/auth/parent";
import { adminActor } from "@/lib/dal/auth";
import * as admissions from "@/lib/services/admissions";
import type { ActionState } from "@/lib/utils/action-state";
import { finishForm } from "@/lib/utils/form-action";
import type { Upload } from "@/lib/utils/send-file";
import type { ChosenDocument, SentDocument } from "@/validations/admission";

function application(formData: FormData) {
  return {
    student_name: formData.get("student_name"),
    father_name: formData.get("father_name") || undefined,
    mother_name: formData.get("mother_name") || undefined,
    date_of_birth: formData.get("date_of_birth") || undefined,
    gender: formData.get("gender") || undefined,
    phone: formData.get("phone") || undefined,
    email: formData.get("email"),
    address: formData.get("address") || undefined,
    class_id: formData.get("class_id"),
    previous_school: formData.get("previous_school") || undefined,
  };
}

/** Where the browser may send the documents, before the application itself. */
export async function startAdmissionUpload(
  formData: FormData,
  files: ChosenDocument[]
): Promise<{ uploads?: Upload[]; error?: string }> {
  const result = await admissions.startAdmissionUpload(
    application(formData),
    files,
    await getVisitorHash()
  );
  return result.ok ? { uploads: result.data } : { error: result.error };
}

/** The documents are already in the storage. Only their paths come here. */
export async function submitAdmission(
  formData: FormData,
  documents: SentDocument[]
): Promise<ActionState> {
  return finishForm(await admissions.submitAdmission(application(formData), documents));
}

export async function approveAdmission(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const result = await admissions.approveAdmission(await adminActor(), {
    id: formData.get("id"),
    section_id: formData.get("section_id"),
    roll_number: formData.get("roll_number"),
  });
  const state = finishForm(result);
  if (!result.ok) return state;
  redirect(`/admin/students/${result.data.studentId}`);
}

export async function rejectAdmission(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  return finishForm(
    await admissions.rejectAdmission(await adminActor(), {
      id: formData.get("id"),
      rejection_reason: formData.get("rejection_reason"),
    })
  );
}
