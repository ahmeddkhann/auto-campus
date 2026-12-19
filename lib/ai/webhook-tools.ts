import "server-only";

import { findTool } from "@/lib/ai/tools";
import { callTool, type ToolResult } from "@/lib/ai/tools/call";
import type { Caller } from "@/lib/ai/tools/types";
import { listChildrenOfPhone } from "@/lib/dal/students";

/**
 * The tools n8n may use through /api/webhooks/tools, by name. It starts empty.
 * Add a name only when the school approved it. A tool that changes something
 * still waits for an admin under AI → AI requests.
 */
export const WEBHOOK_TOOLS: string[] = [];

/** These work on the account of whoever is signed in, and n8n is nobody. */
const NEEDS_A_PERSON = ["update_my_profile"];

/** Stands for n8n where a tool asks who is acting. It is not a real account. */
const N8N: Caller = { role: "admin", userId: "00000000-0000-0000-0000-000000000000" };

export async function runWebhookTool(
  { tool: name, input, phone }: { tool: string; input: unknown; phone?: string },
  allowed: string[] = WEBHOOK_TOOLS
): Promise<ToolResult & { allowed: boolean }> {
  const tool = allowed.includes(name) ? findTool(name) : undefined;
  // The same answer whether the tool is unknown or only not allowed.
  if (!tool || NEEDS_A_PERSON.includes(name)) {
    return { ok: false, allowed: false, error: "This tool is not allowed." };
  }

  let caller: Caller;
  // First, so that n8n never gets more from a tool than it needs.
  if (tool.roles.includes("automation")) caller = { role: "automation" };
  else if (tool.roles.includes("admin")) caller = N8N;
  else if (tool.roles.includes("parent")) {
    // About a child: the number says which children, n8n cannot name one.
    const children = phone ? await listChildrenOfPhone(phone) : [];
    if (children.length === 0) {
      return {
        ok: false,
        allowed: true,
        error: "Send `phone` with the number of a confirmed guardian.",
      };
    }
    caller = { role: "parent", studentIds: children.map(({ id }) => id) };
  } else {
    return { ok: false, allowed: false, error: "This tool is not allowed." };
  }
  return { ...(await callTool(caller, name, input, { source: "webhook" })), allowed: true };
}
