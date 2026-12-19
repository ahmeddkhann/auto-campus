"use server";

import { redirect } from "next/navigation";

import { adminActor } from "@/lib/dal/auth";
import * as staff from "@/lib/services/staff";
import { readAvatarChange } from "@/lib/storage/avatars";
import type { ActionState } from "@/lib/utils/action-state";
import { finishForm } from "@/lib/utils/form-action";

function readStaffForm(formData: FormData) {
  return {
    full_name: formData.get("full_name"),
    phone: formData.get("phone") || "",
    designation: formData.get("designation") || "",
    salary: formData.get("salary") || 0,
  };
}

export async function createSupportStaff(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const result = await staff.createSupportStaff(
    await adminActor(),
    readStaffForm(formData)
  );
  const state = finishForm(result);
  if (!result.ok) return state;
  redirect("/admin/staff");
}

export async function updateSupportStaff(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  return finishForm(
    await staff.updateSupportStaff(await adminActor(), {
      id: formData.get("id"),
      ...readStaffForm(formData),
    })
  );
}

export async function deleteSupportStaff(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  return finishForm(
    await staff.deleteSupportStaff(await adminActor(), {
      id: formData.get("id"),
    })
  );
}

export async function upsertPrincipal(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  return finishForm(
    await staff.savePrincipal(
      await adminActor(),
      {
        full_name: formData.get("full_name"),
        phone: formData.get("phone") || "",
        email: formData.get("email") || "",
        qualification: formData.get("qualification") || "",
        salary: formData.get("salary") || 0,
      },
      readAvatarChange(formData)
    )
  );
}
