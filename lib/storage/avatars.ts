import "server-only";

import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { IMAGE_EXTENSIONS, contentMatchesType } from "@/lib/utils/file-type";
import { checkAvatarFile } from "@/validations/avatar";

const BUCKET = "avatars";
const SIGNED_URL_SECONDS = 6 * 60 * 60;

/**
 * `avatar_url` columns hold a storage path in the private `avatars` bucket
 * (e.g. `{profile_id}/1734300000000.jpg`). Older rows may hold a full URL.
 */
function isStoragePath(value: string | null | undefined): value is string {
  return !!value && !/^https?:\/\//i.test(value);
}

/** A photo to set, or `remove` to clear the current one. */
export type AvatarChange = { file: File | null; remove: boolean };

/** Reads the AvatarField of a form. */
export function readAvatarChange(formData: FormData): AvatarChange {
  const file = formData.get("avatar");
  return {
    file: file instanceof File && file.size > 0 ? file : null,
    remove: formData.get("remove_avatar") === "on",
  };
}

/** Validates and uploads an avatar under `folder`. Returns the storage path. */
export async function uploadAvatar(
  folder: string,
  file: File
): Promise<{ path: string } | { error: string }> {
  const message = checkAvatarFile(file);
  if (message) return { error: message };
  if (!(await contentMatchesType(file))) {
    return { error: "That file does not look like a valid image." };
  }

  const path = `${folder}/${Date.now()}.${IMAGE_EXTENSIONS[file.type]}`;
  const { error } = await createSupabaseAdmin()
    .storage.from(BUCKET)
    .upload(path, file, { contentType: file.type });
  if (error) {
    console.error("Avatar upload failed:", error.message);
    return { error: "Could not upload the photo. Please try again." };
  }
  return { path };
}

/** Deletes a stored avatar. Full URLs (not ours) and empty values are ignored. */
export async function removeAvatar(value: string | null | undefined) {
  if (!isStoragePath(value)) return;
  const { error } = await createSupabaseAdmin()
    .storage.from(BUCKET)
    .remove([value]);
  if (error) console.error("Avatar delete failed:", error.message);
}

/** Display URL for an `avatar_url` value: signed for storage paths. */
export async function getAvatarUrl(
  value: string | null | undefined
): Promise<string | null> {
  if (!value) return null;
  if (!isStoragePath(value)) return value;
  const { data, error } = await createSupabaseAdmin()
    .storage.from(BUCKET)
    .createSignedUrl(value, SIGNED_URL_SECONDS);
  if (error) {
    console.error("Avatar signed URL failed:", error.message);
    return null;
  }
  return data.signedUrl;
}

/**
 * Works out the new `avatar_url` for a photo change.
 * - `value: undefined` means "leave the column unchanged".
 * - Call `commit()` after the row is saved (removes the old photo) or
 *   `rollback()` if saving failed (removes the just-uploaded photo).
 */
export async function prepareAvatarChange(
  change: AvatarChange,
  folder: string,
  current: string | null | undefined
): Promise<
  | { error: string }
  | {
      value: string | null | undefined;
      commit: () => Promise<void>;
      rollback: () => Promise<void>;
    }
> {
  const noop = async () => {};

  if (change.file) {
    const uploaded = await uploadAvatar(folder, change.file);
    if ("error" in uploaded) return uploaded;
    return {
      value: uploaded.path,
      commit: () => removeAvatar(current),
      rollback: () => removeAvatar(uploaded.path),
    };
  }

  if (change.remove && current) {
    return { value: null, commit: () => removeAvatar(current), rollback: noop };
  }

  return { value: undefined, commit: noop, rollback: noop };
}
