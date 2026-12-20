"use server";

import { redirect } from "next/navigation";

import { adminActor } from "@/lib/dal/auth";
import * as guardians from "@/lib/services/guardians";
import * as students from "@/lib/services/students";
import type { ActionState } from "@/lib/utils/action-state";
import { finishForm } from "@/lib/utils/form-action";

function readStudentForm(formData: FormData) {
  return {
    full_name: formData.get("full_name"),
    email: formData.get("email"),
    roll_number: formData.get("roll_number"),
    father_name: formData.get("father_name") || "",
    mother_name: formData.get("mother_name") || "",
    date_of_birth: formData.get("date_of_birth") || "",
    gender: formData.get("gender") || "",
    address: formData.get("address") || "",
    phone: formData.get("phone") || "",
    section_id: formData.get("section_id"),
    status: formData.get("status") || "active",
    vehicle_id: formData.get("vehicle_id") || "",
  };
}

export async function createStudent(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const result = await students.createStudent(
    await adminActor(),
    readStudentForm(formData)
  );
  const state = finishForm(result);
  if (!result.ok) return state;
  redirect("/admin/students");
}

export async function updateStudent(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  return finishForm(
    await students.updateStudent(await adminActor(), {
      id: formData.get("id"),
      ...readStudentForm(formData),
    })
  );
}

export async function changeSubjectsOfStudents(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  return finishForm(
    await students.changeSubjectsOfStudents(await adminActor(), {
      student_ids: formData.getAll("student_ids"),
      subject_ids: formData.getAll("subject_ids"),
      change: formData.get("change"),
    })
  );
}

export async function deleteStudent(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  return finishForm(
    await students.deleteStudent(await adminActor(), { id: formData.get("id") })
  );
}

export async function saveGuardianContact(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  return finishForm(
    await guardians.saveGuardianContact(await adminActor(), {
      student_id: formData.get("student_id"),
      guardian_email: formData.get("guardian_email") ?? "",
      email_confirmed: formData.get("email_confirmed") === "on",
      guardian_phone: formData.get("guardian_phone") ?? "",
      phone_confirmed: formData.get("phone_confirmed") === "on",
    })
  );
}
