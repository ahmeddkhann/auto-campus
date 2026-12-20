"use server";

import { adminActor, staffActor } from "@/lib/dal/auth";
import * as documents from "@/lib/services/documents";
import type { ServiceResult } from "@/lib/services/core";
import type { ActionState } from "@/lib/utils/action-state";
import { finishForm } from "@/lib/utils/form-action";

/** The answer for a page that needs more than a message. */
function withData<T>(
  result: ServiceResult<T>
): { data: T; error?: undefined } | { error: string; data?: undefined } {
  return result.ok ? { data: result.data } : { error: result.error };
}

export async function startDocument(input: {
  title: string;
  /** Left out by a teacher, whose documents are only for them. */
  audience?: string;
  fileName: string;
  size: number;
}) {
  return withData(await documents.startDocument(await staffActor(), input));
}

export async function startNewVersion(input: { id: string; fileName: string; size: number }) {
  return withData(await documents.startNewVersion(await adminActor(), input));
}

export async function finishUpload(id: string): Promise<ActionState> {
  return finishForm(await documents.finishUpload(await staffActor(), { id }));
}

export async function changeDocument(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return finishForm(
    await documents.changeDocument(await adminActor(), {
      id: formData.get("id"),
      title: formData.get("title"),
      audience: formData.get("audience"),
    })
  );
}

export async function retryDocument(id: string): Promise<ActionState> {
  return finishForm(await documents.retryDocument(await staffActor(), { id }));
}

export async function removeDocument(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return finishForm(
    await documents.removeDocument(await staffActor(), { id: formData.get("id") })
  );
}

export async function switchDocuments(on: boolean): Promise<ActionState> {
  return finishForm(await documents.switchDocuments(await adminActor(), { on: on === true }));
}

export async function tryQuestion(input: { question: string; audience: string }) {
  return withData(await documents.tryQuestion(await adminActor(), input));
}
