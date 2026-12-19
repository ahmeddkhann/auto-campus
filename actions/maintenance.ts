"use server";

import { redirect } from "next/navigation";

import { adminActor } from "@/lib/dal/auth";
import * as maintenance from "@/lib/services/maintenance";
import type { ActionState } from "@/lib/utils/action-state";
import { finishForm } from "@/lib/utils/form-action";

function readCostForm(formData: FormData) {
  return {
    title: formData.get("title"),
    description: formData.get("description") || undefined,
    amount: formData.get("amount"),
    month: formData.get("month"),
    year: formData.get("year"),
    category: formData.get("category") || undefined,
  };
}

export async function createMaintenanceCost(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  return finishForm(
    await maintenance.createMaintenanceCost(
      await adminActor(),
      readCostForm(formData)
    )
  );
}

export async function updateMaintenanceCost(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  return finishForm(
    await maintenance.updateMaintenanceCost(await adminActor(), {
      id: formData.get("id"),
      ...readCostForm(formData),
    })
  );
}

export async function deleteMaintenanceCost(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const state = finishForm(
    await maintenance.deleteMaintenanceCost(await adminActor(), {
      id: formData.get("id"),
    })
  );
  if (state?.error) return state;
  redirect("/admin/maintenance");
}
