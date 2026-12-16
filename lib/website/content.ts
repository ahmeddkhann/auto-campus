import {
  DEFAULT_COLORS,
  HEX_COLOR,
  type SiteColors,
} from "@/lib/utils/site-theme";
import type { Database, Json } from "@/lib/types/database";

/**
 * Everything the public website shows. The site, the editor and the preview
 * all use this one shape. An empty string means "not set".
 *
 * No server imports: the editor uses it in the browser.
 */
export type SiteContent = {
  name: string;
  tagline: string;
  logoUrl: string;
  colors: SiteColors;
  heroText: string;
  heroImageUrl: string;
  aboutText: string;
  contactEmail: string;
  contactPhone: string;
  address: string;
  socialLinks: SocialLinks;
  show: Record<BuiltInSection, boolean>;
  sections: CustomSection[];
};

export const SECTION_LAYOUTS = [
  { key: "text", label: "Text only" },
  { key: "image-left", label: "Image on the left" },
  { key: "image-right", label: "Image on the right" },
] as const;

export type SectionLayout = (typeof SECTION_LAYOUTS)[number]["key"];

/** A block the admin adds to the home page, kept in `custom_sections`. */
export type CustomSection = {
  id: string;
  title: string;
  text: string;
  imageUrl: string;
  layout: SectionLayout;
};

export const MAX_SECTIONS = 10;

/** Built-in home page parts that can be switched off, kept in `meta_data`. */
export const BUILT_IN_SECTIONS = [
  { key: "features", label: "Features", metaKey: "show_features" },
  { key: "roles", label: "Made for everyone at school", metaKey: "show_roles" },
  {
    key: "admissions",
    label: "Admissions are open",
    metaKey: "show_admissions",
  },
] as const;

export type BuiltInSection = (typeof BUILT_IN_SECTIONS)[number]["key"];

export const SOCIAL_PLATFORMS = [
  { key: "facebook", label: "Facebook", example: "https://facebook.com/yourschool" },
  { key: "instagram", label: "Instagram", example: "https://instagram.com/yourschool" },
  { key: "youtube", label: "YouTube", example: "https://youtube.com/@yourschool" },
  { key: "x", label: "X", example: "https://x.com/yourschool" },
  { key: "whatsapp", label: "WhatsApp", example: "https://wa.me/923001234567" },
] as const;

export type SocialPlatform = (typeof SOCIAL_PLATFORMS)[number]["key"];
export type SocialLinks = Record<SocialPlatform, string>;

export const DEFAULT_SITE_NAME = "Autocampus";
export const DEFAULT_HERO_TEXT =
  "One place for admissions, classes, attendance, exams, fees and staff, so the school office spends less time on paperwork and more time on students.";

export function defaultAboutText(name: string) {
  return `${name} manages admissions, classes, attendance, exams and fees in one place. Apply for admission online, and the school office will review your application.`;
}

type SettingsRow = Database["public"]["Tables"]["site_settings"]["Row"];

function text(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function color(value: unknown, fallback: string) {
  return typeof value === "string" && HEX_COLOR.test(value) ? value : fallback;
}

export function jsonObject(value: Json | undefined): Record<string, Json | undefined> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value
    : {};
}

function customSections(value: Json | undefined): CustomSection[] {
  if (!Array.isArray(value)) return [];
  return value.slice(0, MAX_SECTIONS).flatMap((item, index) => {
    const saved = jsonObject(item);
    const title = text(saved.title);
    if (!title) return [];
    return {
      id: text(saved.id) || `section-${index}`,
      title,
      text: text(saved.text),
      imageUrl: text(saved.imageUrl),
      layout:
        SECTION_LAYOUTS.find(({ key }) => key === saved.layout)?.key ?? "text",
    };
  });
}

/** Reads a saved row. Anything missing or malformed becomes its default. */
export function siteContentFromRow(row: SettingsRow | null): SiteContent {
  const meta = jsonObject(row?.meta_data);
  const links = jsonObject(row?.social_links);

  return {
    name: text(row?.school_name) || DEFAULT_SITE_NAME,
    tagline: text(row?.tagline),
    logoUrl: text(row?.logo_url),
    colors: {
      primary: color(row?.primary_color, DEFAULT_COLORS.primary),
      secondary: color(row?.secondary_color, DEFAULT_COLORS.secondary),
      accent: color(row?.accent_color, DEFAULT_COLORS.accent),
    },
    heroText: text(meta.hero_text),
    heroImageUrl: text(row?.hero_image_url),
    aboutText: text(row?.about_text),
    contactEmail: text(row?.contact_email),
    contactPhone: text(row?.contact_phone),
    address: text(row?.address),
    socialLinks: Object.fromEntries(
      SOCIAL_PLATFORMS.map(({ key }) => {
        const url = text(links[key]);
        return [key, /^https:\/\//i.test(url) ? url : ""];
      })
    ) as SocialLinks,
    show: Object.fromEntries(
      BUILT_IN_SECTIONS.map(({ key, metaKey }) => [key, meta[metaKey] !== false])
    ) as SiteContent["show"],
    sections: customSections(row?.custom_sections),
  };
}

/** Every image the content uses, to find the ones a save leaves unused. */
export function siteImageUrls(content: SiteContent): string[] {
  return [
    content.logoUrl,
    content.heroImageUrl,
    ...content.sections.map((section) => section.imageUrl),
  ].filter(Boolean);
}
