"use server";

import { adminActor } from "@/lib/dal/auth";
import * as salaries from "@/lib/services/salaries";
import type { ActionState } from "@/lib/utils/action-state";
import { finishForm } from "@/lib/utils/form-action";

export async function processMonthlySalaries(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const entries = formData.getAll("employee_key").map((value) => {
    const key = String(value);
    const [employee_type, employee_id] = key.split(":");
    return {
      employee_type,
      employee_id,
      base_salary: formData.get(`base_${key}`),
      bonus: formData.get(`bonus_${key}`) || 0,
    };
  });

  return finishForm(
    await salaries.processMonthlySalaries(await adminActor(), {
      month: Number(formData.get("month")),
      year: Number(formData.get("year")),
      entries,
    })
  );
}
