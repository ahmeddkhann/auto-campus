"use server";

import { updateTag } from "next/cache";

import { adminActor, requireAdmin } from "@/lib/dal/auth";
import { SITE_SETTINGS_TAG } from "@/lib/dal/settings";
import * as website from "@/lib/services/website";
import { uploadSiteImage } from "@/lib/storage/site-images";
import type { ActionState } from "@/lib/utils/action-state";
import { finishForm } from "@/lib/utils/form-action";
import type { SiteContent } from "@/lib/website/content";
import { isSiteImageKind } from "@/validations/website";

/** Saves the whole website. Saving publishes it at once. */
export async function saveWebsite(content: SiteContent): Promise<ActionState> {
  const result = await website.saveWebsite(await adminActor(), content);
  if (result.ok) updateTag(SITE_SETTINGS_TAG);
  return finishForm(result);
}

/** Uploads one picked image. It goes live only when the website is saved. */
export async function uploadWebsiteImage(
  formData: FormData
): Promise<{ url: string } | { error: string }> {
  await requireAdmin();

  const kind = formData.get("kind");
  const file = formData.get("file");
  if (!isSiteImageKind(kind) || !(file instanceof File) || file.size === 0) {
    return { error: "Please choose an image." };
  }
  return uploadSiteImage(kind, file);
}
