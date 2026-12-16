import "server-only";

import { cacheLife, cacheTag } from "next/cache";

import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { DEFAULT_COLORS, type SiteColors } from "@/lib/utils/site-theme";

/** Cleared by every action that writes `site_settings`. */
export const SITE_SETTINGS_TAG = "site-settings";

/** Uncached read, for the admin form and emails. */
export async function getSiteSettings() {
  const admin = createSupabaseAdmin();
  const { data, error } = await admin
    .from("site_settings")
    .select("*")
    .limit(1)
    .maybeSingle();

  if (error) {
    throw error;
  }

  return data;
}

export async function getSchoolName() {
  const settings = await getSiteSettings();
  return settings?.school_name ?? "Autocampus";
}

export type PublicSite = {
  name: string;
  tagline: string | null;
  logoUrl: string | null;
  aboutText: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  address: string | null;
  colors: SiteColors;
};

/**
 * Cached read for the public website. A database error is thrown, not
 * replaced by defaults, so a brief outage never gets cached as the real site.
 */
export async function getPublicSite(): Promise<PublicSite> {
  "use cache";
  cacheTag(SITE_SETTINGS_TAG);
  cacheLife("hours");

  const settings = await getSiteSettings();
  const text = (value: string | null | undefined) => value?.trim() || null;

  return {
    name: text(settings?.school_name) ?? "Autocampus",
    tagline: text(settings?.tagline),
    logoUrl: text(settings?.logo_url),
    aboutText: text(settings?.about_text),
    contactEmail: text(settings?.contact_email),
    contactPhone: text(settings?.contact_phone),
    address: text(settings?.address),
    colors: {
      primary: settings?.primary_color ?? DEFAULT_COLORS.primary,
      secondary: settings?.secondary_color ?? DEFAULT_COLORS.secondary,
      accent: settings?.accent_color ?? DEFAULT_COLORS.accent,
    },
  };
}
