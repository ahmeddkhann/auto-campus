"use server";

import { revalidatePath, updateTag } from "next/cache";

import { requireAdmin } from "@/lib/dal/auth";
import { SITE_SETTINGS_TAG, getSiteSettings } from "@/lib/dal/settings";
import { removeSiteImages, uploadSiteImage } from "@/lib/storage/site-images";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import type { ActionState } from "@/lib/utils/action-state";
import {
  BUILT_IN_SECTIONS,
  jsonObject,
  siteContentFromRow,
  siteImageUrls,
  type SiteContent,
} from "@/lib/website/content";
import { isSiteImageKind, siteContentSchema } from "@/validations/website";

/** Saves the whole website. Saving publishes it at once. */
export async function saveWebsite(content: SiteContent): Promise<ActionState> {
  await requireAdmin();

  const parsed = siteContentSchema.safeParse(content);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid settings." };
  }
  const site = parsed.data;

  const existing = await getSiteSettings();
  const payload = {
    school_name: site.name,
    tagline: site.tagline || null,
    logo_url: site.logoUrl || null,
    primary_color: site.colors.primary,
    secondary_color: site.colors.secondary,
    accent_color: site.colors.accent,
    hero_image_url: site.heroImageUrl || null,
    about_text: site.aboutText || null,
    contact_email: site.contactEmail || null,
    contact_phone: site.contactPhone || null,
    address: site.address || null,
    social_links: site.socialLinks,
    custom_sections: site.sections,
    meta_data: {
      ...jsonObject(existing?.meta_data),
      hero_text: site.heroText,
      ...Object.fromEntries(
        BUILT_IN_SECTIONS.map(({ key, metaKey }) => [metaKey, site.show[key]])
      ),
    },
    updated_at: new Date().toISOString(),
  };

  const table = createSupabaseAdmin().from("site_settings");
  const { error } = existing
    ? await table.update(payload).eq("id", existing.id)
    : await table.insert(payload);
  if (error) {
    console.error("Saving the website failed:", error.message);
    return { error: "Could not save the website. Please try again." };
  }

  updateTag(SITE_SETTINGS_TAG);
  revalidatePath("/admin/website");

  const inUse = new Set(siteImageUrls(site));
  await removeSiteImages(
    siteImageUrls(siteContentFromRow(existing)).filter((url) => !inUse.has(url))
  );

  return { success: "Saved. Your website is up to date." };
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
