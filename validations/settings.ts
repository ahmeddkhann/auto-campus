import { z } from "zod";

import { HEX_COLOR } from "@/lib/utils/site-theme";

const color = (label: string) =>
  z.string().regex(HEX_COLOR, `${label} must be a colour like #1a56db`);

export const siteSettingsSchema = z.object({
  school_name: z.string().min(1, "School name is required").max(200),
  tagline: z.string().max(300).optional().or(z.literal("")),
  logo_url: z.string().url().optional().or(z.literal("")),
  hero_image_url: z.string().url().optional().or(z.literal("")),
  primary_color: color("Primary color"),
  secondary_color: color("Secondary color"),
  accent_color: color("Accent color"),
  about_text: z.string().max(5000).optional().or(z.literal("")),
  contact_email: z.string().email().optional().or(z.literal("")),
  contact_phone: z.string().max(50).optional().or(z.literal("")),
  address: z.string().max(500).optional().or(z.literal("")),
});
