import { createClient } from "@/lib/supabase/client";

const TRIES = 3;

/** Where the server said the file may go, once. */
export type Upload = { bucket: string; path: string; token: string };

/**
 * Sends a file from the browser straight to the private storage. Returns false
 * when it did not work after three tries.
 */
export async function sendFile({ bucket, path, token }: Upload, file: File) {
  for (let attempt = 1; attempt <= TRIES; attempt++) {
    const { error } = await createClient()
      .storage.from(bucket)
      .uploadToSignedUrl(path, token, file, { contentType: file.type });
    if (!error) return true;
    console.error(`Upload try ${attempt} failed:`, error.message);
    if (attempt < TRIES) await new Promise((resolve) => setTimeout(resolve, attempt * 2000));
  }
  return false;
}
