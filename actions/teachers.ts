"use server";

import { redirect } from "next/navigation";

import { adminActor } from "@/lib/dal/auth";
import * as teachers from "@/lib/services/teachers";
import type { ActionState } from "@/lib/utils/action-state";
import { finishForm } from "@/lib/utils/form-action";

export async function createTeacher(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const result = await teachers.createTeacher(await adminActor(), {
    full_name: formData.get("full_name"),
    email: formData.get("email"),
    password: formData.get("password"),
    phone: formData.get("phone") || "",
    employee_id: formData.get("employee_id"),
    qualification: formData.get("qualification") || "",
    salary: formData.get("salary") || 0,
  });
  const state = finishForm(result);
  if (!result.ok) return state;
  redirect("/admin/teachers");
}

export async function updateTeacher(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  return finishForm(
    await teachers.updateTeacher(await adminActor(), {
      id: formData.get("id"),
      full_name: formData.get("full_name"),
      phone: formData.get("phone") || "",
      employee_id: formData.get("employee_id"),
      qualification: formData.get("qualification") || "",
      salary: formData.get("salary") || 0,
      password: formData.get("password") || "",
    })
  );
}

export async function deleteTeacher(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  return finishForm(
    await teachers.deleteTeacher(await adminActor(), { id: formData.get("id") })
  );
}
