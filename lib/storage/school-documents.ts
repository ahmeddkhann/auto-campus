import "server-only";

import { createSupabaseAdmin } from "@/lib/supabase/admin";

/** Private bucket. A file has the name of its row in `school_documents`. */
export const DOCUMENTS_BUCKET = "school-documents";
const pathOf = (id: string) => `${id}.pdf`;

const bucket = () => createSupabaseAdmin().storage.from(DOCUMENTS_BUCKET);

/**
 * A one-time address for the browser to send the file to. The file does not
 * pass through our server, because Vercel refuses requests above 4.5 MB.
 */
export async function createDocumentUpload(id: string) {
  // Sending it again after a lost connection must not fail.
  const { data, error } = await bucket().createSignedUploadUrl(pathOf(id), { upsert: true });
  if (error) {
    console.error("Document upload address failed:", error.message);
    return null;
  }
  return { bucket: DOCUMENTS_BUCKET, path: data.path, token: data.token };
}

export async function downloadDocument(id: string) {
  const { data, error } = await bucket().download(pathOf(id));
  if (error) throw error;
  return new Uint8Array(await data.arrayBuffer());
}

/** Returns false when the file is still there. */
export async function removeDocumentFile(id: string) {
  const { error } = await bucket().remove([pathOf(id)]);
  if (error) console.error("Document file delete failed:", error.message);
  return !error;
}
