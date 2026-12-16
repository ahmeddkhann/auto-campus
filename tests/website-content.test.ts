import assert from "node:assert/strict";
import { test } from "node:test";

import { DEFAULT_COLORS } from "@/lib/utils/site-theme";
import {
  MAX_SECTIONS,
  siteContentFromRow,
  siteImageUrls,
  type CustomSection,
  type SiteContent,
} from "@/lib/website/content";
import { checkSiteImage, siteContentSchema } from "@/validations/website";

type Row = NonNullable<Parameters<typeof siteContentFromRow>[0]>;

const row: Row = {
  id: "1",
  school_name: "Green Valley",
  tagline: null,
  logo_url: null,
  hero_image_url: null,
  primary_color: "#112233",
  secondary_color: "#445566",
  accent_color: "#778899",
  about_text: null,
  contact_email: null,
  contact_phone: null,
  address: null,
  social_links: {},
  custom_sections: [],
  meta_data: {},
  updated_at: "2026-12-16T00:00:00Z",
};

const section = (changes: Partial<CustomSection> = {}): CustomSection => ({
  id: "a",
  title: "Our history",
  text: "",
  imageUrl: "",
  layout: "text",
  ...changes,
});

const content = (changes: Partial<SiteContent> = {}): SiteContent => ({
  ...siteContentFromRow(row),
  ...changes,
});

const firstError = (value: unknown) =>
  siteContentSchema.safeParse(value).error?.issues[0]?.message;

test("no saved row gives a complete default site", () => {
  const site = siteContentFromRow(null);
  assert.equal(site.name, "Autocampus");
  assert.deepEqual(site.colors, DEFAULT_COLORS);
  assert.deepEqual(site.show, { features: true, roles: true, admissions: true });
  assert.deepEqual(site.sections, []);
  assert.equal(firstError(site), undefined);
});

test("damaged saved data is dropped, not shown", () => {
  const site = siteContentFromRow({
    ...row,
    primary_color: "red;}body{display:none}",
    social_links: { facebook: "javascript:alert(1)", x: 5, youtube: "https://youtube.com/@gv" },
    custom_sections: [null, "text", { title: " " }, { title: "Kept", layout: "odd" }],
    meta_data: ["wrong shape"],
  });
  assert.equal(site.colors.primary, DEFAULT_COLORS.primary);
  assert.equal(site.socialLinks.facebook, "");
  assert.equal(site.socialLinks.x, "");
  assert.equal(site.socialLinks.youtube, "https://youtube.com/@gv");
  assert.deepEqual(site.sections, [
    section({ id: "section-3", title: "Kept" }),
  ]);
});

test("a section stays on unless it was switched off", () => {
  const { show } = siteContentFromRow({ ...row, meta_data: { show_roles: false } });
  assert.deepEqual(show, { features: true, roles: false, admissions: true });
});

test("the saved order of sections is kept", () => {
  const sections = ["c", "a", "b"].map((id) => section({ id, title: id }));
  assert.equal(firstError(content({ sections })), undefined);
  const saved = siteContentFromRow({ ...row, custom_sections: sections });
  assert.deepEqual(saved.sections, sections);
});

test("bad input is refused with a clear message", () => {
  const { colors, socialLinks } = content();
  const cases: Array<[Partial<SiteContent>, RegExp]> = [
    [{ name: "  " }, /School name is required/],
    [{ colors: { ...colors, accent: "red" } }, /Accent colour must be a colour/],
    [{ contactEmail: "nope" }, /not a valid email/],
    [{ logoUrl: "javascript:alert(1)" }, /Logo could not be read/],
    [{ socialLinks: { ...socialLinks, x: "http://x.com/a" } }, /X link must start with https/],
    [{ sections: [section({ title: "" })] }, /needs a title/],
    [{ sections: Array.from({ length: MAX_SECTIONS + 1 }, (_, i) => section({ id: `${i}` })) }, /up to 10 sections/],
  ];
  for (const [changes, message] of cases) {
    assert.match(firstError(content(changes)) ?? "accepted", message);
  }
});

test("every image in use is listed, so cleanup never removes one", () => {
  const site = content({
    logoUrl: "https://s/logo.png",
    heroImageUrl: "https://s/hero.png",
    // Kept even while the layout hides it.
    sections: [section({ imageUrl: "https://s/a.png", layout: "text" }), section({ id: "b" })],
  });
  assert.deepEqual(siteImageUrls(site), ["https://s/logo.png", "https://s/hero.png", "https://s/a.png"]);
});

test("images are limited by type and size", () => {
  const file = (type: string, mb: number) =>
    new File([new Uint8Array(mb * 1024 * 1024)], "f", { type });
  assert.equal(checkSiteImage("logo", file("image/png", 2)), null);
  assert.match(checkSiteImage("logo", file("image/png", 3)) ?? "", /2 MB/);
  assert.equal(checkSiteImage("hero", file("image/webp", 5)), null);
  assert.match(checkSiteImage("hero", file("image/svg+xml", 1)) ?? "", /JPG, PNG or WebP/);
});
