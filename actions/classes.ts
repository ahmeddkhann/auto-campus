"use server";

import { adminActor } from "@/lib/dal/auth";
import * as classes from "@/lib/services/classes";
import type { ActionState } from "@/lib/utils/action-state";
import { finishForm } from "@/lib/utils/form-action";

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

export async function deleteSection(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  return finishForm(
    await classes.deleteSection(await adminActor(), { id: formData.get("id") })
  );
}

export async function saveAdmissionRules(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const number = (name: string) =>
    formData.get(name) ? Number(formData.get(name)) : null;
  return finishForm(
    await classes.saveAdmissionRules(await adminActor(), {
      class_id: formData.get("class_id"),
      min_age: number("min_age"),
      max_age: number("max_age"),
      sections: formData.getAll("section_id").map((id) => ({
        section_id: id,
        capacity: number(`capacity_${id}`),
      })),
    })
  );
}
