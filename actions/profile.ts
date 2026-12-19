"use server";

import { getSession } from "@/lib/auth/session";
import * as profile from "@/lib/services/profile";
import { readAvatarChange } from "@/lib/storage/avatars";
import type { ActionState } from "@/lib/utils/action-state";
import { finishForm } from "@/lib/utils/form-action";

async function updateOwnProfile(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const session = await getSession();
  if (!session || (session.role !== "admin" && session.role !== "teacher")) {
    return { error: "You must be signed in to update your profile." };
  }

  return finishForm(
    await profile.updateOwnProfile(
      { role: session.role, userId: session.sub },
      {
        full_name: formData.get("full_name"),
        phone: formData.get("phone") || "",
        password: formData.get("password") || "",
      },
      readAvatarChange(formData)
    )
  );
}

/** @deprecated Prefer updateOwnProfile — kept for admin form imports. */
export async function updateAdminProfile(
  prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  return updateOwnProfile(prev, formData);
}

export { updateOwnProfile };
