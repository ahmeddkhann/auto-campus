"use server";

import { adminActor } from "@/lib/dal/auth";
import * as classes from "@/lib/services/classes";
import type { ActionState } from "@/lib/utils/action-state";
import { finishButton, finishForm } from "@/lib/utils/form-action";

export async function createSection(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  return finishForm(
    await classes.createSection(await adminActor(), {
      class_id: formData.get("class_id"),
      name: formData.get("name"),
    })
  );
}

export async function updateSection(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  return finishForm(
    await classes.updateSection(await adminActor(), {
      id: formData.get("id"),
      name: formData.get("name"),
    })
  );
}

export async function deleteSection(formData: FormData): Promise<void> {
  finishButton(
    await classes.deleteSection(await adminActor(), { id: formData.get("id") })
  );
}
