import "server-only";

import { findTool } from "@/lib/ai/tools";
import type { ChangeTool, Preview } from "@/lib/ai/tools/types";
import { sendChangeWaitingEmail } from "@/lib/auth/mail";
import { getAiSettings } from "@/lib/dal/ai";
import {
  done,
  fail,
  rowId,
  type Actor,
  type ServiceResult,
} from "@/lib/services/core";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import type { Json } from "@/lib/types/database";

export type ActionSource = 
  | "admin_chat"
  | "teacher_chat"
  | "admission_review"
  | "webhook";

/** How long a person has to confirm. Nobody is watching when n8n asks. */
const CONFIRM_MINUTES: Record<ActionSource, number> = {
  admin_chat: 15,
  teacher_chat: 15,
  admission_review: 15,
  webhook: 24 * 60,
};

const LOG_PAGES = ["/admin/ai/actions"];

/** Saves what a tool would do, for a person to confirm. Changes nothing yet. */
export async function proposeAction(
  requestedBy: Actor | null,
  source: ActionSource,
  tool: ChangeTool,
  input: Record<string, unknown>,
  preview: Preview
): Promise<string> {
  const { data, error } = await createSupabaseAdmin()
    .from("ai_actions")
    .insert({
      tool: tool.name,
      status: "proposed",
      input: input as Json,
      preview: preview as Json,
      source,
      requested_by: requestedBy?.userId ?? null,
      expires_at: new Date(Date.now() + CONFIRM_MINUTES[source] * 60_000).toISOString(),
    })
    .select("id")
    .single();
  if (error) throw error;

  if (source === "webhook") {
    // The change is saved and can be confirmed, also when the email fails.
    try {
      await sendChangeWaitingEmail({
        title: preview.title,
        hours: CONFIRM_MINUTES.webhook / 60,
      });
    } catch (mailError) {
      console.error("Could not email the admin about a waiting change:", mailError);
    }
  }
  return data.id;
}

/**
 * The waiting request, when this person may decide about it: the one who asked,
 * or any admin when nobody in particular did, as with n8n.
 */
async function loadForDecision(actor: Actor, id: string) {
  const { data: action, error } = await createSupabaseAdmin()
    .from("ai_actions")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (error || !action) return fail("Action not found.");
  const isOwn = action.requested_by
    ? action.requested_by === actor.userId
    : actor.role === "admin";
  return isOwn
    ? done("", [], action)
    : fail("Only the person who asked for this can decide about it.");
}

/**
 * Runs a proposed action exactly as it was previewed. Only one click can win:
 * the row is claimed before anything runs.
 */
export async function confirmAction(
  actor: Actor,
  input: { id: unknown; secret?: unknown }
): Promise<ServiceResult<unknown>> {
  const id = rowId(input);
  if (!id) return fail("Action not found.");
  if (!(await getAiSettings()).enabled) {
    return fail("AI features are switched off.");
  }

  const found = await loadForDecision(actor, id);
  if (!found.ok) return found;
  const action = found.data;
  const supabase = createSupabaseAdmin();
  const tool = findTool(action.tool);
  if (tool?.kind !== "change" || !tool.roles.includes(actor.role)) {
    return fail("This action is not allowed.");
  }

  const stored = action.input as Record<string, unknown>;
  if (tool.secret) {
    const { field, label, minLength } = tool.secret;
    if (typeof input.secret !== "string" || input.secret.length < minLength) {
      return fail(`${label} needs at least ${minLength} characters.`);
    }
    stored[field] = input.secret;
  }

  const now = new Date().toISOString();
  const { data: claimed, error: claimError } = await supabase
    .from("ai_actions")
    .update({ status: "running", confirmed_by: actor.userId, confirmed_at: now })
    .eq("id", id)
    .eq("status", "proposed")
    .gt("expires_at", now)
    .select("id");
  if (claimError) return fail("Could not start the action. Please try again.");
  if (!claimed.length) {
    return fail(
      action.status === "proposed"
        ? "This waited too long and can no longer be confirmed. Please ask for it again."
        : "This action was already handled."
    );
  }

  let result: ServiceResult<unknown>;
  try {
    result = await tool.run(actor, stored);
  } catch (error) {
    console.error(`AI action ${tool.name} failed:`, error);
    result = fail(
      "Something went wrong part way. Please check what was saved before trying again."
    );
  }

  const { error: saveError } = await supabase
    .from("ai_actions")
    .update({
      status: result.ok ? "done" : "failed",
      result: result.ok ? { message: result.message } : null,
      error: result.ok ? null : result.error,
      finished_at: new Date().toISOString(),
    })
    .eq("id", id);
  if (saveError) console.error("Saving an AI action failed:", saveError.message);

  return { ...result, changed: [...result.changed, ...LOG_PAGES] };
}

export async function cancelAction(actor: Actor, input: { id: unknown }) {
  const id = rowId(input);
  if (!id) return fail("Action not found.");
  const found = await loadForDecision(actor, id);
  if (!found.ok) return found;

  const { data, error } = await createSupabaseAdmin()
    .from("ai_actions")
    .update({
      status: "cancelled",
      confirmed_by: actor.userId,
      finished_at: new Date().toISOString(),
    })
    .eq("id", id)
    .eq("status", "proposed")
    .select("id");
  if (error) return fail("Could not cancel the action. Please try again.");
  return data.length
    ? done("Cancelled. Nothing was changed.", LOG_PAGES)
    : fail("This action was already handled.");
}
