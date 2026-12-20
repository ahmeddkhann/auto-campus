"use server";

import { adminActor } from "@/lib/dal/auth";
import * as accounts from "@/lib/services/accounts";
import type { ActionState } from "@/lib/utils/action-state";
import { finishForm } from "@/lib/utils/form-action";

export async function setAccountActive(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  return finishForm(
    await accounts.setAccountActive(await adminActor(), {
      id: formData.get("id"),
      active: formData.get("active") === "yes",
    })
  );
}
