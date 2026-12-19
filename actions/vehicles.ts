"use server";

import { adminActor } from "@/lib/dal/auth";
import * as vehicles from "@/lib/services/vehicles";
import type { ActionState } from "@/lib/utils/action-state";
import { finishForm } from "@/lib/utils/form-action";

function readVehicleForm(formData: FormData) {
  return {
    name: formData.get("name"),
    registration_number: formData.get("registration_number") || "",
    capacity: String(formData.get("capacity") ?? "").trim(),
    monthly_fee: formData.get("monthly_fee"),
    is_active: formData.get("is_active") === "on",
  };
}

export async function createVehicle(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  return finishForm(
    await vehicles.createVehicle(await adminActor(), readVehicleForm(formData))
  );
}

export async function updateVehicle(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  return finishForm(
    await vehicles.updateVehicle(await adminActor(), {
      id: formData.get("id"),
      ...readVehicleForm(formData),
    })
  );
}

export async function deleteVehicle(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  return finishForm(
    await vehicles.deleteVehicle(await adminActor(), { id: formData.get("id") })
  );
}
