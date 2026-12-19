import "server-only";

import { createHmac, randomBytes } from "node:crypto";
import { cookies, headers } from "next/headers";

import { hashKey } from "@/lib/ai/integration-key";
import { sendParentCodeEmail } from "@/lib/auth/mail";
import { generateOTP, hashOTP, verifyOTP } from "@/lib/auth/otp";
import { getSchoolName } from "@/lib/dal/settings";
import { createSupabaseAdmin } from "@/lib/supabase/admin";

/**
 * How a parent proves who they are on the website: the child's roll number plus
 * a code sent to the confirmed guardian email. Separate from staff logins.
 */
export const CODE_MINUTES = 10;
export const MAX_TRIES = 5;
const SESSION_MINUTES = 60;
const MAX_CODES_PER_VISITOR = 10;
const MAX_CODES_PER_STUDENT = 3;
const COOKIE = "parent_session";

const minutes = (count: number) => count * 60_000;
const HOUR = minutes(60);
const inFuture = (ms: number) => new Date(Date.now() + ms).toISOString();

const LOCKED = "There were too many wrong codes. Please try again in an hour.";
const ASK_AGAIN = "This code no longer works. Please ask for a new one.";

type Answer<T> = ({ ok: true } & T) | { ok: false; error: string };
const refuse = (error: string) => ({ ok: false as const, error });

const table = () => createSupabaseAdmin().from("parent_verifications");

/** A visitor is only known by a keyed hash of their address, never by the address. */
export async function getVisitorHash() {
  const list = await headers();
  const address =
    list.get("x-forwarded-for")?.split(",")[0].trim() ||
    list.get("x-real-ip") ||
    "unknown";
  return createHmac("sha256", process.env.SESSION_SECRET ?? "")
    .update(`visitor:${address}`)
    .digest("hex");
}

/**
 * Starts a check. The answer comes before the roll number is even looked up, so
 * neither the text nor the time it takes shows whether the student exists.
 * `deliver` does the rest and must run after the answer was sent.
 */
export async function requestParentCode(
  rollNumber: string,
  visitorHash: string
): Promise<Answer<{ id: string; deliver: () => Promise<void> }>> {
  const roll = rollNumber.trim();
  if (!roll || roll.length > 50) return refuse("Please enter the roll number.");

  const { count: locks, error: lockError } = await table()
    .select("id", { count: "exact", head: true })
    .eq("visitor_hash", visitorHash)
    .gt("locked_until", new Date().toISOString());
  if (lockError) throw lockError;
  if (locks) return refuse(LOCKED);

  const code = generateOTP();
  const { data: row, error } = await table()
    .insert({
      visitor_hash: visitorHash,
      code_hash: await hashOTP(code),
      expires_at: inFuture(minutes(CODE_MINUTES)),
    })
    .select("id")
    .single();
  if (error) throw error;

  // Counted after adding, so requests at the same moment cannot slip through.
  const { count, error: countError } = await table()
    .select("id", { count: "exact", head: true })
    .eq("visitor_hash", visitorHash)
    .gte("created_at", inFuture(-HOUR));
  if (countError) throw countError;
  if ((count ?? 0) > MAX_CODES_PER_VISITOR) {
    await table().delete().eq("id", row.id);
    return refuse("You asked for too many codes. Please try again in an hour.");
  }
  return { ok: true, id: row.id, deliver: () => deliver(row.id, roll, code) };
}

/** Sends the code when there is exactly one student and a confirmed email. */
async function deliver(id: string, roll: string, code: string) {
  try {
    // Old checks are of no use to anybody.
    await table().delete().lt("created_at", inFuture(-30 * 24 * HOUR));

    const { data: students, error } = await createSupabaseAdmin()
      .from("students")
      .select("id, guardian_email, guardian_email_confirmed_at")
      .eq("roll_number", roll)
      .eq("status", "active")
      .limit(2);
    if (error) throw error;
    const [student] = students;
    if (
      students.length !== 1 ||
      !student.guardian_email ||
      !student.guardian_email_confirmed_at
    ) {
      return;
    }

    // Only a check that belongs to a student can ever succeed.
    const { error: linkError } = await table()
      .update({ student_id: student.id })
      .eq("id", id);
    if (linkError) throw linkError;
    const [recent, locks] = await Promise.all([
      table()
        .select("id", { count: "exact", head: true })
        .eq("student_id", student.id)
        .gte("created_at", inFuture(-HOUR)),
      table()
        .select("id", { count: "exact", head: true })
        .eq("student_id", student.id)
        .gt("locked_until", new Date().toISOString()),
    ]);
    const allowed =
      recent.count !== null &&
      recent.count <= MAX_CODES_PER_STUDENT &&
      locks.count === 0;
    if (!allowed) {
      await table().update({ student_id: null }).eq("id", id);
      return;
    }
    await sendParentCodeEmail({
      to: student.guardian_email,
      code,
      minutes: CODE_MINUTES,
      schoolName: await getSchoolName(),
    });
  } catch (error) {
    console.error("Sending a parent code failed:", error);
  }
}

/** Checks a code. On success the parent gets a session for that one student. */
export async function checkParentCode(
  id: string,
  code: string
): Promise<Answer<{ token: string }>> {
  const { data: row, error } = await table()
    .select("id, student_id, code_hash, attempts, expires_at, locked_until, verified_at")
    .eq("id", id)
    .maybeSingle();
  if (error || !row?.code_hash || row.verified_at) return refuse(ASK_AGAIN);
  if (row.locked_until && new Date(row.locked_until).getTime() > Date.now()) {
    return refuse(LOCKED);
  }
  if (row.attempts >= MAX_TRIES || new Date(row.expires_at).getTime() <= Date.now()) {
    return refuse(ASK_AGAIN);
  }

  // The try is used up before the code is compared, so many guesses at the same
  // moment still count one by one.
  const attempts = row.attempts + 1;
  const { data: claimed, error: claimError } = await table()
    .update({ attempts })
    .eq("id", id)
    .eq("attempts", row.attempts)
    .is("verified_at", null)
    .select("id");
  if (claimError || claimed.length === 0) return refuse("Please try again.");

  const isRight = await verifyOTP(code.replace(/\s/g, ""), row.code_hash);
  if (!isRight || !row.student_id) {
    if (attempts < MAX_TRIES) {
      const left = MAX_TRIES - attempts;
      return refuse(
        `This code is not right. You have ${left} ${left === 1 ? "try" : "tries"} left.`
      );
    }
    const { error: lockError } = await table()
      .update({ locked_until: inFuture(HOUR) })
      .eq("id", id);
    if (lockError) throw lockError;
    return refuse(LOCKED);
  }

  const token = randomBytes(32).toString("hex");
  const { data: opened, error: openError } = await table()
    .update({
      verified_at: new Date().toISOString(),
      session_hash: hashKey(token),
      session_expires_at: inFuture(minutes(SESSION_MINUTES)),
    })
    .eq("id", id)
    .is("verified_at", null)
    .select("id");
  if (openError || opened.length === 0) return refuse(ASK_AGAIN);
  return { ok: true, token };
}

/** The one student a session may see, or null. */
export async function studentOfSession(token: string | undefined) {
  if (!token) return null;
  const { data, error } = await table()
    .select("student_id")
    .eq("session_hash", hashKey(token))
    .gt("session_expires_at", new Date().toISOString())
    .maybeSingle();
  if (error) throw error;
  return data?.student_id ?? null;
}

/** Ends every session for a student, for example when the contact changes. */
export async function endSessionsOfStudent(studentId: string) {
  // An open code stops working too.
  const now = new Date().toISOString();
  const { error } = await table()
    .update({ session_expires_at: now, expires_at: now })
    .eq("student_id", studentId);
  if (error) throw error;
}

export async function getParentStudent() {
  return studentOfSession((await cookies()).get(COOKIE)?.value);
}

export async function saveParentCookie(token: string) {
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: SESSION_MINUTES * 60,
    path: "/",
  });
}

export async function endParentSession() {
  const store = await cookies();
  const token = store.get(COOKIE)?.value;
  store.delete(COOKIE);
  if (!token) return;
  const { error } = await table()
    .update({ session_expires_at: new Date().toISOString() })
    .eq("session_hash", hashKey(token));
  if (error) throw error;
}
