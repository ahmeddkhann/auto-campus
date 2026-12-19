import "server-only";

import { getSiteSettings } from "@/lib/dal/settings";
import {
  done,
  fail,
  invalid,
  requireRole,
  type Actor,
} from "@/lib/services/core";
import { removeSiteImages } from "@/lib/storage/site-images";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import {
  siteContentFromRow,
  siteImageUrls,
} from "@/lib/website/content";
import { jsonObject } from "@/lib/website/home-sections";
import { siteContentSchema } from "@/validations/website";

/**
 * Saves the whole website. Saving publishes it at once, so the caller must also
 * clear the cached settings (`SITE_SETTINGS_TAG`).
 */
export async function saveWebsite(actor: Actor, input: unknown) {
  requireRole(actor, "admin");
  const parsed = siteContentSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "Please check what you filled in.");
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
      hero_button: site.heroButton,
      hero_second_button: site.heroSecondButton,
      urdu: site.ur,
    },
    updated_at: new Date().toISOString(),
  };

  const table = createSupabaseAdmin().from("site_settings");
  const { error } = existing
    ? await table.update(payload).eq("id", existing.id)
    : await table.insert(payload);
  if (error) {
    console.error("Saving the website failed:", error.message);
    return fail("Could not save the website. Please try again.");
  }

  const inUse = new Set(siteImageUrls(site));
  await removeSiteImages(
    siteImageUrls(siteContentFromRow(existing)).filter((url) => !inUse.has(url))
  );

  return done("Saved. Your website is up to date.", ["/admin/website"]);
}
