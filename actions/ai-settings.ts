"use server";

import { adminActor } from "@/lib/dal/auth";
import * as ai from "@/lib/services/ai-settings";
import type { ActionState } from "@/lib/utils/action-state";
import { finishForm } from "@/lib/utils/form-action";

export async function saveAiSettings(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const isOn = (name: string) => formData.get(name) === "on";
  return finishForm(
    await ai.saveAiSettings(await adminActor(), {
      enabled: isOn("enabled"),
      parentChat: isOn("parentChat"),
      adminChat: isOn("adminChat"),
      whatsapp: isOn("whatsapp"),
      provider: formData.get("provider") || null,
      level: formData.get("level"),
      limitStaff: formData.get("limitStaff"),
      limitVisitor: formData.get("limitVisitor"),
      limitTotal: formData.get("limitTotal"),
    })
  );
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
  return finishForm(await ai.removeProviderKey(await adminActor(), { provider }));
}

export async function testProvider(
  provider: string
): Promise<(ActionState & { tests?: ai.ModelTest[] }) | null> {
  const result = await ai.testProvider(await adminActor(), { provider });
  return result.ok
    ? { success: result.message, tests: result.data }
    : { error: result.error };
}
