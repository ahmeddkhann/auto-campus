"use server";

import { adminActor } from "@/lib/dal/auth";
import * as fines from "@/lib/services/fines";
import type { ActionState } from "@/lib/utils/action-state";
import { finishForm } from "@/lib/utils/form-action";

export async function imposeFine(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  return finishForm(
    await fines.imposeFine(await adminActor(), {
      student_id: formData.get("student_id"),
      amount: formData.get("amount"),
      reason: formData.get("reason"),
    })
  );
}

export async function markFinePaid(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  return finishForm(
    await fines.markFinePaid(await adminActor(), { id: formData.get("id") })
  );
}
