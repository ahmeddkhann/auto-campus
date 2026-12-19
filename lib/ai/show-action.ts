import "server-only";

import type { ActionView } from "@/lib/ai/action-view";
import { findTool } from "@/lib/ai/tools";
import type { Preview } from "@/lib/ai/tools/types";
import type { Json } from "@/lib/types/database";

/** Turns a saved action into what the screens show. Never includes its input. */
export function showAction(row: {
  id: string;
  tool: string;
  preview: Json;
  status: string;
  result: Json | null;
  error: string | null;
  expires_at: string;
}): ActionView {
  const tool = findTool(row.tool);
  const expired =
    row.status === "proposed" && new Date(row.expires_at).getTime() <= Date.now();
  const status = expired ? "expired" : (row.status as ActionView["status"]);
  const result = row.result as { message?: string } | null;
  const messages: Partial<Record<ActionView["status"], string>> = {
    done: result?.message ?? "Done.",
    failed: row.error ?? "This did not work.",
    cancelled: "Cancelled. Nothing was changed.",
    expired: "This preview is too old. Nothing was changed.",
    running:
      "This was started but did not report back. Check what was saved before trying again.",
  };
  return {
    id: row.id,
    preview: row.preview as unknown as Preview,
    status,
    message: messages[status],
    ...(tool?.kind === "change" && tool.secret && { secret: tool.secret }),
  };
}
