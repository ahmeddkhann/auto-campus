"use server";

import { updateTag } from "next/cache";

import { AI_SETTINGS_TAG } from "@/lib/dal/ai";
import { adminActor } from "@/lib/dal/auth";
import * as ai from "@/lib/services/ai-settings";
import type { ActionState } from "@/lib/utils/action-state";
import { finishForm } from "@/lib/utils/form-action";

export async function saveAiSettings(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const isOn = (name: string) => formData.get(name) === "on";
  const result = await ai.saveAiSettings(await adminActor(), {
    enabled: isOn("enabled"),
    parentChat: isOn("parentChat"),
    adminChat: isOn("adminChat"),
    whatsapp: isOn("whatsapp"),
    provider: formData.get("provider") || null,
    level: formData.get("level"),
    limitStaff: formData.get("limitStaff"),
    limitVisitor: formData.get("limitVisitor"),
    limitTotal: formData.get("limitTotal"),
  });
  updateTag(AI_SETTINGS_TAG);
  return finishForm(result);
}

export async function saveProviderKey(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  return finishForm(
    await ai.saveProviderKey(await adminActor(), {
      provider: formData.get("provider"),
      key: formData.get("key"),
    })
  );
}

export async function removeProviderKey(provider: string): Promise<ActionState> {
  const result = await ai.removeProviderKey(await adminActor(), { provider });
  updateTag(AI_SETTINGS_TAG); // Removing the key in use switches AI off.
  return finishForm(result);
}

export async function testProvider(
  provider: string
): Promise<(ActionState & { tests?: ai.ModelTest[] }) | null> {
  const result = await ai.testProvider(await adminActor(), { provider });
  return result.ok
    ? { success: result.message, tests: result.data }
    : { error: result.error };
}

export async function createN8nKey(): Promise<
  (ActionState & { key?: string }) | null
> {
  const result = await ai.createN8nKey(await adminActor());
  return { ...finishForm(result), ...(result.ok && { key: result.data.key }) };
}

export async function removeN8nKey(): Promise<ActionState> {
  return finishForm(await ai.removeN8nKey(await adminActor()));
}
