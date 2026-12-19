import { createHash, timingSafeEqual } from "node:crypto";

import { cleanUpDocuments, processDocuments } from "@/lib/documents/process";

export const maxDuration = 300;
const WORK_MS = 240_000;

const hash = (text: string) => createHash("sha256").update(text).digest();

/**
 * The daily check (see vercel.json). It finishes what was left when an admin
 * closed the Documents page. Vercel sends CRON_SECRET along by itself.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET ?? "";
  const sent = request.headers.get("authorization") ?? "";
  if (secret.length < 16 || !timingSafeEqual(hash(sent), hash(`Bearer ${secret}`))) {
    return Response.json({ error: "Not allowed." }, { status: 401 });
  }
  try {
    await cleanUpDocuments();
    return Response.json({ worked: await processDocuments(WORK_MS) });
  } catch (error) {
    console.error("The daily check of documents failed:", error);
    return Response.json({ error: "Something went wrong." }, { status: 500 });
  }
}
