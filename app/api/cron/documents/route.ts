import { createHash, timingSafeEqual } from "node:crypto";

import { cleanUpDocuments, processDocuments } from "@/lib/documents/process";
import { cleanUpAdmissionFiles } from "@/lib/storage/admission-files";

export const maxDuration = 300;
const WORK_MS = 240_000;

const hash = (text: string) => createHash("sha256").update(text).digest();

/**
 * The daily check (see vercel.json). It finishes what was left when an admin
 * closed the Documents page, and deletes files of admission forms that were
 * never sent. Vercel sends CRON_SECRET along by itself.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET ?? "";
  const sent = request.headers.get("authorization") ?? "";
  if (secret.length < 16 || !timingSafeEqual(hash(sent), hash(`Bearer ${secret}`))) {
    return Response.json({ error: "Not allowed." }, { status: 401 });
  }
  try {
    await cleanUpAdmissionFiles();
  } catch (error) {
    // Reading the school documents goes on anyway.
    console.error("Deleting old admission files failed:", error);
  }
  try {
    await cleanUpDocuments();
    return Response.json({ worked: await processDocuments(WORK_MS) });
  } catch (error) {
    console.error("The daily check of documents failed:", error);
    return Response.json({ error: "Something went wrong." }, { status: 500 });
  }
}
