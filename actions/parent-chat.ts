"use server";

import { after } from "next/server";

import {
  checkParentCode,
  endParentSession,
  getParentStudent,
  getVisitorHash,
  requestParentCode,
  saveParentCookie,
} from "@/lib/auth/parent";
import { isFeatureOn } from "@/lib/ai/open";
import { getAiSettings } from "@/lib/dal/ai";
import { getStudentDetail } from "@/lib/dal/student-detail";

// These are open to everyone, so they check every value they get.

const OFF = { error: "The chat is switched off right now." };
const FAILED = { error: "Something went wrong. Please try again." };

async function isOn() {
  return isFeatureOn(await getAiSettings(), "parent_chat");
}

/** The name of the child this visitor may ask about, if any. */
export async function getMyChild(): Promise<string | null> {
  const studentId = await getParentStudent();
  return studentId ? ((await getStudentDetail(studentId))?.full_name ?? null) : null;
}

export async function askParentCode(
  rollNumber: string
): Promise<{ id: string } | { error: string }> {
  try {
    if (!(await isOn())) return OFF;
    const result = await requestParentCode(String(rollNumber), await getVisitorHash());
    if (!result.ok) return { error: result.error };
    after(result.deliver);
    return { id: result.id };
  } catch (error) {
    console.error("Asking for a parent code failed:", error);
    return FAILED;
  }
}

export async function enterParentCode(
  id: string,
  code: string
): Promise<{ child: string | null } | { error: string }> {
  try {
    if (!(await isOn())) return OFF;
    const result = await checkParentCode(String(id), String(code));
    if (!result.ok) return { error: result.error };
    await saveParentCookie(result.token);
    return { child: await getMyChild() };
  } catch (error) {
    console.error("Checking a parent code failed:", error);
    return FAILED;
  }
}

export async function leaveParentChat() {
  await endParentSession();
}
