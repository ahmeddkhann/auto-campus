"use server";

import { updateTag } from "next/cache";

import { staffActor } from "@/lib/dal/auth";
import { SITE_SETTINGS_TAG } from "@/lib/dal/settings";
import * as ai from "@/lib/services/ai-actions";
import type { ActionState } from "@/lib/utils/action-state";
import { finishForm } from "@/lib/utils/form-action";

export async function confirmAiAction(
  id: string,
  secret?: string
): Promise<ActionState> {
  const result = await ai.confirmAction(await staffActor(), { id, secret });
  if (result.changed.includes("/admin/website")) updateTag(SITE_SETTINGS_TAG);
  return finishForm(result);
}

export async function cancelAiAction(id: string): Promise<ActionState> {
  return finishForm(await ai.cancelAction(await staffActor(), { id }));
}
