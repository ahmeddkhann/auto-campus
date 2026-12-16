import { z } from "zod";

import { HEX_COLOR } from "@/lib/utils/site-theme";
import {
  MAX_SECTIONS,
  SECTION_LAYOUTS,
  SOCIAL_PLATFORMS,
  type SiteContent,
  type SocialLinks,
} from "@/lib/website/content";

const MB = 1024 * 1024;

export const SITE_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const SITE_IMAGE_ACCEPT = SITE_IMAGE_TYPES.join(",");
export const SITE_IMAGE_KINDS = {
  logo: { label: "Logo", maxMb: 2 },
  hero: { label: "Main image", maxMb: 5 },
  section: { label: "Section image", maxMb: 5 },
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
  z.string().regex(HEX_COLOR, `${label} must be a colour like #1a56db.`);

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

export const siteContentSchema: z.ZodType<SiteContent> = z.object({
  name: optionalText("School name", 200).min(1, "School name is required."),
  tagline: optionalText("Tagline", 300),
  logoUrl: imageUrl("Logo"),
  colors: z.object({
    primary: color("Primary colour"),
    secondary: color("Secondary colour"),
    accent: color("Accent colour"),
  }),
  heroText: optionalText("Intro text", 500),
  heroImageUrl: imageUrl("Main image"),
  aboutText: optionalText("About text", 5000),
  contactEmail: z
    .string()
    .trim()
    .refine((value) => value === "" || z.email().safeParse(value).success, {
      message: "Contact email is not a valid email address.",
    }),
  contactPhone: optionalText("Contact phone", 50),
  address: optionalText("Address", 500),
  socialLinks: z.object(
    Object.fromEntries(
      SOCIAL_PLATFORMS.map(({ key, label }) => [key, socialLink(label)])
    )
  ) as unknown as z.ZodType<SocialLinks>,
  show: z.object({
    features: z.boolean(),
    roles: z.boolean(),
    admissions: z.boolean(),
  }),
  sections: z
    .array(
      z.object({
        id: z.string().min(1).max(100),
        title: optionalText("Section title", 120).min(
          1,
          "Every section needs a title."
        ),
        text: optionalText("Section text", 3000),
        imageUrl: imageUrl("Section image"),
        layout: z.enum(SECTION_LAYOUTS.map(({ key }) => key)),
      })
    )
    .max(MAX_SECTIONS, `You can add up to ${MAX_SECTIONS} sections.`),
});
