import "server-only";

import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { MATERIAL_TYPES } from "@/lib/papers/questions";

/** Private bucket. Files are in a folder per teacher. */
const BUCKET = "study-material";
const LINK_SECONDS = 60 * 60;

export async function uploadMaterial(teacherId: string, file: File) {
  const path = `${teacherId}/${crypto.randomUUID()}.${MATERIAL_TYPES[file.type].extension}`;
  const { error } = await createSupabaseAdmin()
    .storage.from(BUCKET)
    .upload(path, file, { contentType: file.type });
  if (error) {
    console.error("Study material upload failed:", error.message);
    return null;
  }
  return path;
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
