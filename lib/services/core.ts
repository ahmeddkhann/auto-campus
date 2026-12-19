import "server-only";

import type { ZodError } from "zod";

import { plainIssue } from "@/lib/utils/plain-messages";

/**
 * Shared functions: the one place where the app's work is done.
 *
 * Form handlers in `actions/` call them today, and the AI tools will call the
 * same ones. A service takes who is asking plus plain values, checks both, does
 * the work and returns a result. It never reads a form, redirects or refreshes
 * a page.
 */

/** Who is asking. `userId` is the `profiles.id` of the signed-in person. */
export type Actor = { role: "admin" | "teacher"; userId: string };

/** A page that shows old data after the work is done. */
export type ChangedPage = string | { layout: string };

export type ServiceResult<T = undefined> =
  | { ok: true; message: string; changed: ChangedPage[]; data: T }
  | { ok: false; error: string; changed: ChangedPage[] };

export function done<T = undefined>(
  message: string,
  changed: ChangedPage[],
  data?: T
): ServiceResult<T> {
  return { ok: true, message, changed, data: data as T };
}

/** Pass `changed` when part of the work was already saved. */
export function fail(error: string, changed: ChangedPage[] = []) {
  return { ok: false as const, error, changed };
}

export function invalid(error: ZodError, fallback: string) {
  const [issue] = error.issues;
  return fail(issue ? plainIssue(issue) : fallback);
}

export function requireRole(actor: Actor, role: Actor["role"]) {
  if (actor.role === role) return;
  const error = new Error(
    role === "admin" ? "Only an admin can do this." : "Only a teacher can do this."
  );
  error.name = "ForbiddenError";
  throw error;
}

export function isDuplicate(error: { message: string; code?: string }) {
  return (
    error.code === "23505" || error.message.toLowerCase().includes("duplicate")
  );
}

/** The id of the row to act on, or null when it is missing. */
export function rowId(input: { id: unknown }) {
  return typeof input.id === "string" && input.id ? input.id : null;
}
