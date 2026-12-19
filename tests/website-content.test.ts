import assert from "node:assert/strict";
import { test } from "node:test";

import { DEFAULT_COLORS } from "@/lib/utils/site-theme";
import {
  siteContentFromRow,
  siteImageUrls,
  siteIn,
  type SiteContent,
} from "@/lib/website/content";
import { MAX_SECTIONS, NO_WORDS, type HomeSection } from "@/lib/website/home-sections";
import { SITE_TEXT, otherLanguagePath, pathIn, sayIn } from "@/lib/website/words";
import { ADMISSION_DOC_MAX_BYTES, checkAdmissionDocuments, submitAdmissionSchema } from "@/validations/admission";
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

const section = (changes: Partial<HomeSection> = {}): HomeSection => ({
  ...NO_WORDS,
  id: "a",
  kind: "text",
  visible: true,
  title: "Our history",
  imageUrl: "",
  layout: "text",
  cards: [],
  ur: NO_WORDS,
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
  assert.deepEqual(site.sections.map(({ id, visible }) => [id, visible]), [["features", true], ["roles", true], ["admissions", true]]);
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
  // An older site: the built-in sections go around its own ones.
  assert.deepEqual(site.sections.map(({ id }) => id), ["features", "roles", "section-3", "admissions"]);
  assert.deepEqual(site.sections[2], section({ id: "section-3", title: "Kept" }));
});

test("a section that was switched off before stays hidden", () => {
  const { sections } = siteContentFromRow({ ...row, meta_data: { show_roles: false } });
  assert.deepEqual(sections.filter(({ visible }) => visible).map(({ id }) => id), ["features", "admissions"]);
});

test("saved sections come back the same: order, cards and Urdu", () => {
  const [features, roles, admissions] = siteContentFromRow(null).sections;
  const sections = [
    admissions,
    section({ id: "c", title: "c", ur: { ...NO_WORDS, title: "ج" } }),
    { ...features, title: "Why us", visible: false, cards: features.cards.slice(0, 2) },
    roles,
  ];
  assert.equal(firstError(content({ sections })), undefined);
  // The older switch no longer counts once a section is saved itself.
  const saved = siteContentFromRow({ ...row, custom_sections: sections, meta_data: { show_roles: false } });
  assert.deepEqual(saved.sections, sections);
});

test("visitors read one language, with English where Urdu is missing", () => {
  const site = content({
    tagline: "Learning together",
    heroText: "Our words",
    ur: { ...content().ur, name: "گرین ویلی" },
    sections: [
      section({ id: "a", title: "History", text: "Old", ur: { ...NO_WORDS, title: "تاریخ" } }),
      section({ id: "b", visible: false }),
    ],
  });
  const urdu = siteIn(site, "ur");
  assert.equal(urdu.name, "گرین ویلی");
  assert.equal(urdu.tagline, "Learning together");
  assert.equal(urdu.heroText, "Our words");
  assert.match(urdu.heroButton, /داخلے/);
  assert.deepEqual(urdu.sections.map(({ title, text }) => [title, text]), [["تاریخ", "Old"]]);

  const english = siteIn(site, "en");
  assert.equal(english.name, "Green Valley");
  assert.equal(english.sections.length, 1);
  assert.equal(english.heroButton, "Apply for admission");
});

test("the language button keeps the visitor on the same page", () => {
  assert.equal(pathIn("ur", "/"), "/ur");
  assert.equal(pathIn("ur", "/about"), "/ur/about");
  for (const path of ["/", "/about", "/admission"]) {
    assert.equal(otherLanguagePath("ur", otherLanguagePath("en", path)), path);
  }
});

test("every message of the admission form exists in Urdu", () => {
  const general = sayIn("ur", "anything else");
  const messages = [
    ...(submitAdmissionSchema.safeParse({ student_name: "", email: "x", class_id: "" }).error?.issues ?? []).map(({ message }) => message),
    checkAdmissionDocuments([new File(["a"], "a.txt", { type: "text/plain" })]),
    checkAdmissionDocuments(Array.from({ length: 4 }, () => new File(["a"], "a.pdf", { type: "application/pdf" }))),
    checkAdmissionDocuments([{ name: "a.pdf", type: "application/pdf", size: ADMISSION_DOC_MAX_BYTES + 1 }]),
    "Could not upload your documents. Please try again.",
    "You sent too many files. Please try again in an hour.",
    "There is no connection. Please try again.",
  ];
  assert.equal(messages.length, 9);
  for (const message of messages) assert.notEqual(sayIn("ur", message ?? ""), general, message ?? "");
  assert.match(sayIn("ur", messages[3] ?? ""), /a\.txt/);
  assert.equal(sayIn("en", "As it is"), "As it is");
  assert.equal(SITE_TEXT.ur.chat.examples.length, SITE_TEXT.en.chat.examples.length);
});

test("bad input is refused with a clear message", () => {
  const { colors, socialLinks } = content();
  const cases: Array<[Partial<SiteContent>, RegExp]> = [
    [{ name: "  " }, /fill in the school name/],
    [{ colors: { ...colors, accent: "red" } }, /Accent colour is not a colour/],
    [{ contactEmail: "nope" }, /full email address/],
    [{ logoUrl: "javascript:alert(1)" }, /Logo could not be read/],
    [{ socialLinks: { ...socialLinks, x: "http://x.com/a" } }, /X link must start with https/],
    [{ sections: [section({ title: "" })] }, /needs a title/],
    [{ sections: Array.from({ length: MAX_SECTIONS + 1 }, (_, i) => section({ id: `${i}` })) }, /up to 13 sections/],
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
  assert.equal(checkSiteImage("hero", file("image/webp", 4)), null);
  // Vercel refuses requests above 4.5 MB.
  assert.match(checkSiteImage("hero", file("image/webp", 5)) ?? "", /4 MB/);
  assert.match(checkSiteImage("hero", file("image/svg+xml", 1)) ?? "", /JPG, PNG or WebP/);
});
