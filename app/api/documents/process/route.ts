import { verifySession } from "@/lib/dal/auth";
import { processDocuments } from "@/lib/documents/process";

export const maxDuration = 120;
/** Short, so that the page can show the progress in between. */
const WORK_MS = 15_000;

/**
 * Called by both Documents pages while something is waiting. It works on whatever
 * is next and tells nothing about it. The login check does not cover /api, so the
 * person is checked here.
 */
export async function POST() {
  try {
    const { user, profile } = await verifySession();
    if (!profile || (user.role !== "admin" && user.role !== "teacher")) {
      return Response.json({ error: "Not allowed." }, { status: 403 });
    }
    return Response.json({ worked: await processDocuments(WORK_MS) });
  } catch (error) {
    console.error("Processing documents failed:", error);
    return Response.json({ error: "Something went wrong." }, { status: 500 });
  }
}
