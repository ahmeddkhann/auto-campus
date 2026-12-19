import "server-only";

import { z } from "zod";

import type { Mask } from "@/lib/ai/mask";
import { toolsFor } from "@/lib/ai/tools";
import { UnknownRecord } from "@/lib/ai/tools/preview";
import type { Caller } from "@/lib/ai/tools/types";
import { proposeAction, type ActionSource } from "@/lib/services/ai-actions";

export type ToolResult =
  | { ok: true; data: unknown }
  | { ok: false; error: string };

/**
 * The one way to use a tool. A lookup returns its data. A change is only
 * prepared here: it waits for a person to confirm it.
 *
 * With a `mask`, personal details never reach the AI (see lib/ai/mask.ts).
 */
export async function callTool(
  caller: Caller,
  name: string,
  given: unknown,
  { mask, source }: { mask?: Mask; source?: ActionSource } = {}
): Promise<ToolResult> {
  const tool = toolsFor(caller.role).find((item) => item.name === name);
  // The same answer whether the tool does not exist or is for someone else.
  if (!tool) return { ok: false, error: `There is no tool called ${name}.` };

  const raw = mask ? mask.reveal(given ?? {}) : (given ?? {});
  const parsed = tool.input.strict().safeParse(raw);
  if (!parsed.success) {
    return { ok: false, error: z.prettifyError(parsed.error) };
  }
  const hide = (value: unknown) => (mask ? mask.hide(value) : value);

  try {
    if (tool.kind === "read") {
      const data = await tool.run(caller, parsed.data);
      const error = data && typeof data === "object" && "error" in data;
      return error
        ? { ok: false, error: String(data.error) }
        : { ok: true, data: hide(data) };
    }

    if (!("userId" in caller) || !source) {
      return { ok: false, error: "This tool cannot be used here." };
    }
    // What was given is kept, not the parsed copy: defaults would otherwise
    // overwrite fields that nobody asked to change.
    const prepared = await tool.prepare(caller, raw as Record<string, unknown>);
    if ("error" in prepared) return { ok: false, error: prepared.error };
    const actionId = await proposeAction(
      // Nobody in particular asked, so any admin may confirm it.
      source === "webhook" ? null : caller,
      source,
      tool,
      prepared.input,
      prepared.preview
    );
    return {
      ok: true,
      data: {
        action_id: actionId,
        status: "Waiting for the person to check the preview and press Confirm. Nothing has changed yet.",
      },
    };
  } catch (error) {
    if (error instanceof UnknownRecord) {
      return { ok: false, error: error.message };
    }
    console.error(`Tool ${name} failed:`, error);
    return { ok: false, error: "The tool could not finish. Please try again." };
  }
}
