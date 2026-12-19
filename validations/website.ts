import { z } from "zod";

import { HEX_COLOR } from "@/lib/utils/site-theme";
import {
  SOCIAL_PLATFORMS,
  type SiteContent,
  type SocialLinks,
} from "@/lib/website/content";
import {
  ICONS,
  MAX_CARDS,
  MAX_SECTIONS,
  SECTION_KINDS,
  SECTION_LAYOUTS,
} from "@/lib/website/home-sections";

const MB = 1024 * 1024;

export const SITE_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const SITE_IMAGE_ACCEPT = SITE_IMAGE_TYPES.join(",");
/** Below 4.5 MB, because Vercel refuses bigger requests to our server. */
export const SITE_IMAGE_KINDS = {
  logo: { label: "Logo", maxMb: 2 },
  hero: { label: "Main image", maxMb: 4 },
  section: { label: "Section image", maxMb: 4 },
} as const;
export type SiteImageKind = keyof typeof SITE_IMAGE_KINDS;

export function isSiteImageKind(value: unknown): value is SiteImageKind {
  return typeof value === "string" && Object.hasOwn(SITE_IMAGE_KINDS, value);
}

/** Returns an error message, or null when the file is acceptable. */
export function checkSiteImage(kind: SiteImageKind, file: File): string | null {
  const { label, maxMb } = SITE_IMAGE_KINDS[kind];
  if (!SITE_IMAGE_TYPES.includes(file.type)) {
    return `${label} must be a JPG, PNG or WebP image.`;
  }
  if (file.size > maxMb * MB) {
    return `${label} must be ${maxMb} MB or smaller.`;
  }
  return null;
}

const optionalText = (label: string, max: number) =>
  z.string().trim().max(max, `${label} must be ${max} characters or fewer.`);

const color = (label: string) =>
  z.string().regex(HEX_COLOR, `${label} is not a colour. Please pick it again.`);

const imageUrl = (label: string) =>
  z
    .string()
    .max(2000)
    .refine(
      (value) =>
        value === "" || (/^https?:\/\//i.test(value) && URL.canParse(value)),
      { message: `${label} could not be read. Please upload it again.` }
    );

const socialLink = (label: string) =>
  z
    .string()
    .trim()
    .max(500, `${label} link must be 500 characters or fewer.`)
    .refine((value) => value === "" || isHttpsUrl(value), {
      message: `${label} link must start with https://`,
    });

function isHttpsUrl(value: string) {
  return /^https:\/\//i.test(value) && URL.canParse(value);
}

/** Words without a rule that they must be filled in. */
const siteWords = {
  name: optionalText("School name", 200),
  tagline: optionalText("The short line about the school", 300),
  heroText: optionalText("Welcome text", 500),
  heroButton: optionalText("A button", 60),
  heroSecondButton: optionalText("A button", 60),
  aboutText: optionalText("About text", 5000),
  address: optionalText("Address", 500),
};
const sectionWords = {
  label: optionalText("The small line above a title", 60),
  title: optionalText("Section title", 120),
  text: optionalText("Section text", 3000),
  button: optionalText("A button", 60),
};
const cardWords = {
  title: optionalText("Card title", 120),
  text: optionalText("Card text", 600),
};

export const siteContentSchema: z.ZodType<SiteContent> = z.object({
  ...siteWords,
  name: siteWords.name.min(1, "Please fill in the school name."),
  ur: z.object(siteWords),
  logoUrl: imageUrl("Logo"),
  colors: z.object({
    primary: color("Primary colour"),
    secondary: color("Secondary colour"),
    accent: color("Accent colour"),
  }),
  heroImageUrl: imageUrl("Main image"),
  contactEmail: z
    .string()
    .trim()
    .refine((value) => value === "" || z.email().safeParse(value).success, {
      message: "Please enter a full email address for the school, like name@example.com.",
    }),
  contactPhone: optionalText("Contact phone", 50),
  socialLinks: z.object(
    Object.fromEntries(
      SOCIAL_PLATFORMS.map(({ key, label }) => [key, socialLink(label)])
    )
  ) as unknown as z.ZodType<SocialLinks>,
  sections: z
    .array(
      z.object({
        ...sectionWords,
        id: z.string().min(1).max(100),
        kind: z.enum(SECTION_KINDS.map(({ key }) => key)),
        visible: z.boolean(),
        title: sectionWords.title.min(1, "Every section needs a title."),
        imageUrl: imageUrl("Section picture"),
        layout: z.enum(SECTION_LAYOUTS.map(({ key }) => key)),
        cards: z
          .array(
            z.object({
              ...cardWords,
              id: z.string().min(1).max(100),
              icon: z.enum(ICONS.map(({ key }) => key)),
              title: cardWords.title.min(1, "Every card needs a title."),
              ur: z.object(cardWords),
            })
          )
          .max(MAX_CARDS, `A section can have up to ${MAX_CARDS} cards.`),
        ur: z.object(sectionWords),
      })
    )
    .max(MAX_SECTIONS, `The home page can have up to ${MAX_SECTIONS} sections.`),
});
