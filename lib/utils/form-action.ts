import "server-only";

import { revalidatePath } from "next/cache";

import type { ServiceResult } from "@/lib/services/core";
import type { ActionState } from "@/lib/utils/action-state";

/** Refreshes the pages a service changed. */
export function refreshPages(result: ServiceResult<unknown>) {
  for (const page of result.changed) {
    if (typeof page === "string") revalidatePath(page);
    else revalidatePath(page.layout, "layout");
  }
}

/** Refreshes the changed pages and returns the message for the form. */
export function finishForm(result: ServiceResult<unknown>): ActionState {
  refreshPages(result);
  return result.ok ? { success: result.message } : { error: result.error };
}

/** For buttons that have no place to show a message, such as Delete. */
export function finishButton(result: ServiceResult<unknown>) {
  refreshPages(result);
  if (!result.ok) console.error("Action failed:", result.error);
}
