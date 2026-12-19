import type { Preview, Secret } from "@/lib/ai/tools/types";

/** One proposed or finished action, ready to show on a screen. */
export type ActionView = {
  id: string;
  preview: Preview;
  status: "proposed" | "running" | "done" | "failed" | "cancelled" | "expired";
  /** What happened, once it is no longer waiting. */
  message?: string;
  secret?: Secret;
};
