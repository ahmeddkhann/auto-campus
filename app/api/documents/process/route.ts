import { verifySession } from "@/lib/dal/auth";
import { processDocuments } from "@/lib/documents/process";

export const maxDuration = 120;
/** Short, so that the page can show the progress in between. */
const WORK_MS = 15_000;

/**
 * Called by the Documents page while something is waiting. The login check does
 * not cover /api, so the admin is checked here.
 */
export async function POST() {
  try {
    const { user, profile } = await verifySession();
    if (!profile || user.role !== "admin") {
      return Response.json({ error: "Not allowed." }, { status: 403 });
    }
    return Response.json({ worked: await processDocuments(WORK_MS) });
  } catch (error) {
    console.error("Processing documents failed:", error);
    return Response.json({ error: "Something went wrong." }, { status: 500 });
  }
}
