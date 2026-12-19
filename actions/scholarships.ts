"use server";

import { adminActor } from "@/lib/dal/auth";
import * as scholarships from "@/lib/services/scholarships";
import type { ActionState } from "@/lib/utils/action-state";
import { finishForm } from "@/lib/utils/form-action";

export async function grantScholarship(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  return finishForm(
    await scholarships.grantScholarship(await adminActor(), {
      student_id: formData.get("student_id"),
      scholarship_percent: formData.get("scholarship_percent"),
      reason: formData.get("reason") || "",
      academic_year: formData.get("academic_year"),
    })
  );
}

export async function deactivateScholarship(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  return finishForm(
    await scholarships.deactivateScholarship(await adminActor(), {
      id: formData.get("id"),
    })
  );
}
