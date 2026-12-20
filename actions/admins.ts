"use server";

import { adminActor } from "@/lib/dal/auth";
import * as admins from "@/lib/services/admins";
import type { ActionState } from "@/lib/utils/action-state";
import { finishForm, goTo } from "@/lib/utils/form-action";

export async function createAdmin(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const result = await admins.createAdmin(await adminActor(), {
    full_name: formData.get("full_name"),
    email: formData.get("email"),
    password: formData.get("password"),
    phone: formData.get("phone") || "",
  });
  const state = finishForm(result);
  if (!result.ok) return state;
  return goTo("/admin/admins", result.message);
}
