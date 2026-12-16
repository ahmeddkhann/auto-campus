import "server-only";

import { cacheLife, cacheTag } from "next/cache";

import { createSupabaseAdmin } from "@/lib/supabase/admin";
import {
  DEFAULT_SITE_NAME,
  siteContentFromRow,
  type SiteContent,
} from "@/lib/website/content";

/** Cleared by every action that writes `site_settings`. */
export const SITE_SETTINGS_TAG = "site-settings";

/** Uncached read, for the website editor and emails. */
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
  return settings?.school_name ?? DEFAULT_SITE_NAME;
}

/**
 * Cached read for the public website. A database error is thrown, not
 * replaced by defaults, so a brief outage never gets cached as the real site.
 */
export async function getPublicSite(): Promise<SiteContent> {
  "use cache";
  cacheTag(SITE_SETTINGS_TAG);
  cacheLife("hours");

  return siteContentFromRow(await getSiteSettings());
}
