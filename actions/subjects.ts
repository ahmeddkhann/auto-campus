"use server";

import { adminActor } from "@/lib/dal/auth";
import * as subjects from "@/lib/services/subjects";
import type { ActionState } from "@/lib/utils/action-state";
import { finishForm } from "@/lib/utils/form-action";

export async function createSubject(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  return finishForm(
    await subjects.createSubject(await adminActor(), {
      name: formData.get("name"),
      code: formData.get("code"),
    })
  );
}

export async function updateSubject(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  return finishForm(
    await subjects.updateSubject(await adminActor(), {
      id: formData.get("id"),
      name: formData.get("name"),
      code: formData.get("code"),
    })
  );
}

export async function deleteSubject(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  return finishForm(
    await subjects.deleteSubject(await adminActor(), { id: formData.get("id") })
  );
}
