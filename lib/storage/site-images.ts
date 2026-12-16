import "server-only";

import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { IMAGE_EXTENSIONS, contentMatchesType } from "@/lib/utils/file-type";
import { checkSiteImage, type SiteImageKind } from "@/validations/website";

/** Public bucket: anyone with the URL can see these images. */
const BUCKET = "school-assets";

export async function uploadSiteImage(
  kind: SiteImageKind,
  file: File
): Promise<{ url: string } | { error: string }> {
  const message = checkSiteImage(kind, file);
  if (message) return { error: message };
  if (!(await contentMatchesType(file))) {
    return { error: "That file does not look like a valid image." };
  }

  const bucket = createSupabaseAdmin().storage.from(BUCKET);
  const path = `${kind}/${crypto.randomUUID()}.${IMAGE_EXTENSIONS[file.type]}`;
  const { error } = await bucket.upload(path, file, {
    contentType: file.type,
    // Every upload gets a new name, so browsers can keep it for a year.
    cacheControl: "31536000",
  });
  if (error) {
    console.error("Site image upload failed:", error.message);
    return { error: "Could not upload the image. Please try again." };
  }
  return { url: bucket.getPublicUrl(path).data.publicUrl };
}

/** Deletes images this app uploaded. URLs from anywhere else are ignored. */
export async function removeSiteImages(urls: string[]) {
  const bucket = createSupabaseAdmin().storage.from(BUCKET);
  const prefix = bucket.getPublicUrl("").data.publicUrl.replace(/\/*$/, "/");
  const paths = urls
    .filter((url) => url.startsWith(prefix))
    .map((url) => url.slice(prefix.length));
  if (paths.length === 0) return;

  const { error } = await bucket.remove(paths);
  if (error) console.error("Site image delete failed:", error.message);
}
