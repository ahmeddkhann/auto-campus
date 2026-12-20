import "server-only";

import { isSwitchedOff } from "@/lib/auth/access";
import { getSession } from "@/lib/auth/session";
import { getTeacherIdByProfile } from "@/lib/dal/teachers";
import type { Actor } from "@/lib/services/core";
import { createSupabaseAdmin } from "@/lib/supabase/admin";

/**
 * Verifies the signed session cookie and loads the matching profile. Somebody
 * who is switched off has no profile here.
 */
export async function verifySession() {
  const session = await getSession();

  if (!session) {
    return { user: null, profile: null };
  }

  const admin = createSupabaseAdmin();
  const { data: profile, error } = await admin
    .from("profiles")
    .select("*")
    .eq("id", session.sub)
    .maybeSingle();

  if (error || !profile || isSwitchedOff(profile)) {
    return { user: session, profile: null };
  }

  return { user: session, profile };
}

/**
 * Returns the current user's profile, or null when not signed in.
 */
export async function getUser() {
  const { profile } = await verifySession();
  return profile;
}

export async function requireAdmin() {
  const { user: session, profile } = await verifySession();

  if (!profile || session.role !== "admin") {
    const err = new Error("Admin access required");
    err.name = "ForbiddenError";
    throw err;
  }

  return session;
}

export async function requireTeacher() {
  const { user: session, profile } = await verifySession();

  if (!profile || session.role !== "teacher") {
    const err = new Error("Teacher access required");
    err.name = "ForbiddenError";
    throw err;
  }

  return session;
}

/** The signed-in admin, as the person asking for a service. */
export async function adminActor(): Promise<Actor> {
  const session = await requireAdmin();
  return { role: "admin", userId: session.sub };
}

/** The signed-in teacher, as the person asking for a service. */
export async function teacherActor(): Promise<Actor> {
  const session = await requireTeacher();
  return { role: "teacher", userId: session.sub };
}

/** The signed-in admin or teacher. The service decides what each may do. */
export async function staffActor(): Promise<Actor> {
  const { user, profile } = await verifySession();
  if (profile && (user.role === "admin" || user.role === "teacher")) {
    return { role: user.role, userId: user.sub };
  }
  const err = new Error("Please sign in again.");
  err.name = "ForbiddenError";
  throw err;
}

/**
 * Gets the `teachers.id` for the currently authenticated user.
 */
export async function getTeacherIdForAuth(): Promise<string | null> {
  const { profile } = await verifySession();
  return profile ? getTeacherIdByProfile(profile.id) : null;
}
