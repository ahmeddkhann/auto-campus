import "server-only";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import type { ServiceResult } from "@/lib/services/core";
import type { ActionState } from "@/lib/utils/action-state";
import { NOTICE_COOKIE } from "@/lib/utils/notice";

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

/** Opens another page after the work was done, and shows the message there. */
export async function goTo(path: string, message: string): Promise<never> {
  (await cookies()).set(NOTICE_COOKIE, message, {
    maxAge: 30,
    path: "/",
    sameSite: "lax",
  });
  redirect(path);
}
