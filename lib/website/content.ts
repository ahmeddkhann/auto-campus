import {
  DEFAULT_COLORS,
  HEX_COLOR,
  type SiteColors,
} from "@/lib/utils/site-theme";
import type { Database } from "@/lib/types/database";
import {
  homeSections,
  jsonObject,
  text,
  type HomeSection,
} from "@/lib/website/home-sections";
import type { Language } from "@/lib/website/words";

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
  heroButton: string;
  heroSecondButton: string;
  /** The home page below the top part, in order. */
  sections: HomeSection[];
  /** The same words in Urdu. Empty ones fall back to English. */
  ur: SiteWords;
};

/** The words of the website outside the home page sections. */
export const SITE_WORDS = [
  "name",
  "tagline",
  "heroText",
  "heroButton",
  "heroSecondButton",
  "aboutText",
  "address",
] as const;
export type SiteWords = Record<(typeof SITE_WORDS)[number], string>;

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
  "A caring school where every child matters. Apply for admission online, ask us a question, or visit us to see the school.";
/** Shown until the admin writes their own words. */
const DEFAULT_UR = {
  heroText:
    "ایک ایسا اسکول جہاں ہر بچہ اہم ہے۔ آن لائن داخلے کی درخواست دیں، ہم سے سوال پوچھیں، یا اسکول دیکھنے تشریف لائیں۔",
  heroButton: "داخلے کی درخواست دیں",
  heroSecondButton: "عملے کا لاگ ان",
};
export const DEFAULT_HERO_BUTTON = "Apply for admission";
export const DEFAULT_HERO_SECOND_BUTTON = "Staff sign in";

export function defaultAboutText(name: string, lang: Language = "en") {
  return lang === "ur"
    ? `${name} میں خوش آمدید۔ آپ داخلے کی درخواست آن لائن دے سکتے ہیں۔ اسکول کا دفتر آپ کی درخواست دیکھ کر آپ سے رابطہ کرے گا۔`
    : `Welcome to ${name}. You can apply for admission online. The school office will check your application and contact you.`;
}

/** The words a visitor sees where the admin left a box empty. */
export function defaultWords(name: string, lang: Language): Partial<SiteWords> {
  return {
    heroText: DEFAULT_HERO_TEXT,
    heroButton: DEFAULT_HERO_BUTTON,
    heroSecondButton: DEFAULT_HERO_SECOND_BUTTON,
    ...(lang === "ur" && DEFAULT_UR),
    aboutText: defaultAboutText(name, lang),
  };
}

type SettingsRow = Database["public"]["Tables"]["site_settings"]["Row"];

function color(value: unknown, fallback: string) {
  return typeof value === "string" && HEX_COLOR.test(value) ? value : fallback;
}

/** Reads a saved row. Anything missing or malformed becomes its default. */
export function siteContentFromRow(row: SettingsRow | null): SiteContent {
  const meta = jsonObject(row?.meta_data);
  const links = jsonObject(row?.social_links);
  const ur = jsonObject(meta.urdu);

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
    heroButton: text(meta.hero_button),
    heroSecondButton: text(meta.hero_second_button),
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
    sections: homeSections(row?.custom_sections, meta),
    ur: Object.fromEntries(
      SITE_WORDS.map((key) => [key, text(ur[key])])
    ) as SiteWords,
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

/** Takes each Urdu word that was filled in, and the English one otherwise. */
function pick<Words extends object>(words: Words & { ur: Partial<Words> }): Words {
  const filled = Object.entries(words.ur).filter(([, value]) => value !== "");
  return { ...words, ...Object.fromEntries(filled) };
}

/** The website as a visitor reads it: one language, with every gap filled. */
export function siteIn(site: SiteContent, lang: Language): SiteContent {
  const own = lang === "ur" ? pick(site) : site;
  const result: SiteContent = {
    ...own,
    sections: site.sections.filter(({ visible }) => visible),
  };
  if (lang === "ur") {
    result.sections = result.sections.map((section) => ({
      ...pick<HomeSection>(section as HomeSection & { ur: Partial<HomeSection> }),
      cards: section.cards.map((card) => pick(card)),
    }));
  }
  for (const [key, value] of Object.entries(defaultWords(own.name, lang))) {
    const name = key as keyof SiteWords;
    if (!result[name]) result[name] = value;
  }
  return result;
}
