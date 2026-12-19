import "server-only";

import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { MATERIAL_TYPES } from "@/lib/papers/questions";

/** Private bucket. Files are in a folder per teacher. */
const BUCKET = "study-material";
const LINK_SECONDS = 60 * 60;

/**
 * A one-time address for the browser to send the file to. The file does not
 * pass through our server, because Vercel refuses requests above 4.5 MB.
 */
export async function createMaterialUpload(teacherId: string, type: string) {
  const path = `${teacherId}/${crypto.randomUUID()}.${MATERIAL_TYPES[type].extension}`;
  const { data, error } = await createSupabaseAdmin()
    .storage.from(BUCKET)
    // Sending it again after a lost connection must not fail.
    .createSignedUploadUrl(path, { upsert: true });
  if (error) {
    console.error("Study material upload address failed:", error.message);
    return null;
  }
  return { bucket: BUCKET, path, token: data.token };
}

/** The type comes from the name we gave the file, not from the browser. */
export async function downloadMaterial(path: string) {
  const type = Object.keys(MATERIAL_TYPES).find((key) =>
    path.endsWith(`.${MATERIAL_TYPES[key].extension}`)
  );
  const { data, error } = await createSupabaseAdmin().storage.from(BUCKET).download(path);
  if (error) {
    console.error("Reading study material failed:", error.message);
    return null;
  }
  return new File([data], "study-material", { type });
}

export async function removeMaterial(path: string | null) {
  if (!path) return;
  const { error } = await createSupabaseAdmin().storage.from(BUCKET).remove([path]);
  if (error) console.error("Study material delete failed:", error.message);
}

export async function getMaterialUrl(path: string | null) {
  if (!path) return null;
  const { data, error } = await createSupabaseAdmin()
    .storage.from(BUCKET)
    .createSignedUrl(path, LINK_SECONDS);
  if (error) console.error("Study material link failed:", error.message);
  return data?.signedUrl ?? null;
}
