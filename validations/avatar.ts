/** Avatar upload limits (bucket `avatars` allows up to 5 MB). Safe for client use. */
export const AVATAR_MAX_BYTES = 2 * 1024 * 1024;
export const AVATAR_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export const AVATAR_ACCEPT = AVATAR_TYPES.join(",");

/** Returns an error message, or null when the file is acceptable. */
export function checkAvatarFile(file: File): string | null {
  if (!(AVATAR_TYPES as readonly string[]).includes(file.type)) {
    return "Photo must be a JPG, PNG or WebP image.";
  }
  if (file.size > AVATAR_MAX_BYTES) {
    return "Photo must be 2 MB or smaller.";
  }
  return null;
}
