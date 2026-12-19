import type { Json } from "@/lib/types/database";

/**
 * The parts of the home page. Every part is saved in `custom_sections`, in the
 * order visitors see them, so an admin can change, move or hide each one.
 *
 * No server imports: the editor uses it in the browser.
 */

export const SECTION_KINDS = [
  { key: "text", label: "Text with a picture" },
  { key: "cards", label: "Cards with icons" },
  { key: "lists", label: "Lists with check marks" },
  { key: "steps", label: "Coloured box with a button and steps" },
] as const;
export type SectionKind = (typeof SECTION_KINDS)[number]["key"];

export const SECTION_LAYOUTS = [
  { key: "text", label: "Text only" },
  { key: "image-left", label: "Picture before the text" },
  { key: "image-right", label: "Picture after the text" },
] as const;
export type SectionLayout = (typeof SECTION_LAYOUTS)[number]["key"];

export const ICONS = [
  { key: "form", label: "Form" },
  { key: "classes", label: "Classes" },
  { key: "calendar", label: "Calendar" },
  { key: "book", label: "Book" },
  { key: "money", label: "Money" },
  { key: "work", label: "Work" },
  { key: "office", label: "Office" },
  { key: "teacher", label: "Teacher" },
  { key: "people", label: "People" },
  { key: "document", label: "Document" },
  { key: "check", label: "Check mark" },
  { key: "bus", label: "Bus" },
  { key: "heart", label: "Heart" },
  { key: "star", label: "Star" },
  { key: "sport", label: "Sport" },
  { key: "computer", label: "Computer" },
] as const;
export type IconKey = (typeof ICONS)[number]["key"];

export type CardWords = { title: string; text: string };
/** In a section of lists, every line of `text` is one point. */
export type SectionCard = CardWords & { id: string; icon: IconKey; ur: CardWords };

export type SectionWords = {
  /** The small line above the title. */
  label: string;
  title: string;
  text: string;
  button: string;
};
export type HomeSection = SectionWords & {
  id: string;
  kind: SectionKind;
  visible: boolean;
  layout: SectionLayout;
  imageUrl: string;
  cards: SectionCard[];
  /** The same words in Urdu. Empty ones fall back to English. */
  ur: SectionWords;
};

/** Includes the three built-in ones. */
export const MAX_SECTIONS = 13;
export const MAX_CARDS = 12;

export const NO_WORDS: SectionWords = { label: "", title: "", text: "", button: "" };

type Pair = [title: string, text: string];
function card(id: string, icon: IconKey, [title, text]: Pair, [urTitle, urText]: Pair): SectionCard {
  return { id, icon, title, text, ur: { title: urTitle, text: urText } };
}

const FEATURES: HomeSection = {
  id: "features",
  kind: "cards",
  visible: true,
  layout: "text",
  imageUrl: "",
  label: "What we offer",
  title: "Everything for your child's school life",
  text: "From the first application to the last exam, the school keeps everything in one place.",
  button: "",
  ur: {
    label: "ہماری سہولیات",
    title: "آپ کے بچے کی تعلیم کے لیے سب کچھ",
    text: "داخلے کی درخواست سے لے کر آخری امتحان تک، اسکول ہر چیز کا ریکارڈ ایک ہی جگہ رکھتا ہے۔",
    button: "",
  },
  cards: [
    card("admissions", "form",
      ["Admission from home", "Fill in the form on your phone or computer and add photos of your documents."],
      ["گھر بیٹھے داخلہ", "اپنے فون یا کمپیوٹر پر فارم بھریں اور کاغذات کی تصویریں ساتھ لگا دیں۔"]),
    card("classes", "classes",
      ["Organised classes", "Every class has its own sections, subjects and teachers."],
      ["منظم کلاسیں", "ہر کلاس کے اپنے سیکشن، مضامین اور اساتذہ ہیں۔"]),
    card("attendance", "calendar",
      ["Daily attendance", "Teachers mark every day who is present, absent or on leave."],
      ["روزانہ حاضری", "اساتذہ روزانہ حاضری، غیر حاضری اور چھٹی کا اندراج کرتے ہیں۔"]),
    card("exams", "book",
      ["Tests and exams", "Marks are saved for every student, so progress is easy to see."],
      ["ٹیسٹ اور امتحانات", "ہر طالب علم کے نمبر محفوظ کیے جاتے ہیں، تاکہ اس کی کارکردگی آسانی سے دیکھی جا سکے۔"]),
    card("fees", "money",
      ["Clear fees", "Monthly fees, payments and scholarships are written down clearly."],
      ["فیس کا واضح حساب", "ماہانہ فیس، ادائیگی اور وظیفے کا صاف حساب رکھا جاتا ہے۔"]),
    card("staff", "work",
      ["A caring team", "Teachers, office and support staff work together for your child."],
      ["مخلص عملہ", "اساتذہ، دفتر اور دیگر عملہ مل کر آپ کے بچے کے لیے کام کرتے ہیں۔"]),
  ],
};

const ROLES: HomeSection = {
  id: "roles",
  kind: "lists",
  visible: true,
  layout: "text",
  imageUrl: "",
  label: "",
  title: "Made for everyone at school",
  text: "Everyone sees what they need. Your child's details stay private.",
  button: "",
  ur: {
    label: "",
    title: "اسکول کے ہر فرد کے لیے",
    text: "ہر شخص صرف وہی دیکھتا ہے جس کی اسے ضرورت ہے۔ آپ کے بچے کی معلومات محفوظ رہتی ہیں۔",
    button: "",
  },
  cards: [
    card("parents", "people",
      ["For parents", "Apply for admission online\nSend documents safely\nGet an answer from the school office"],
      ["والدین کے لیے", "داخلے کی آن لائن درخواست دیں\nکاغذات محفوظ طریقے سے بھیجیں\nاسکول کے دفتر سے جواب پائیں"]),
    card("teachers", "teacher",
      ["For teachers", "See their classes and students\nMake tests and enter marks\nMark daily attendance"],
      ["اساتذہ کے لیے", "اپنی کلاسیں اور طلبہ دیکھیں\nٹیسٹ بنائیں اور نمبر درج کریں\nروزانہ حاضری لگائیں"]),
    card("office", "office",
      ["For the school office", "Handle admissions and classes\nKeep track of fees and salaries\nSee clear reports"],
      ["اسکول کے دفتر کے لیے", "داخلے اور کلاسیں سنبھالیں\nفیس اور تنخواہوں کا حساب رکھیں\nواضح رپورٹیں دیکھیں"]),
  ],
};

const ADMISSIONS: HomeSection = {
  id: "admissions",
  kind: "steps",
  visible: true,
  layout: "text",
  imageUrl: "",
  label: "",
  title: "Admissions are open",
  text: "Apply online in a few minutes. Nothing to print and no waiting in line.",
  button: "Start your application",
  ur: {
    label: "",
    title: "داخلے جاری ہیں",
    text: "چند منٹ میں آن لائن درخواست دیں۔ نہ کچھ پرنٹ کرنا ہے، نہ قطار میں لگنا ہے۔",
    button: "درخواست شروع کریں",
  },
  cards: [
    card("form", "form",
      ["Fill in the form", "Tell us about your child and the class you want."],
      ["فارم بھریں", "اپنے بچے کے بارے میں بتائیں اور کلاس چنیں۔"]),
    card("documents", "document",
      ["Add documents", "A birth certificate or old report card, as a photo or PDF."],
      ["کاغذات لگائیں", "پیدائش کا سرٹیفکیٹ یا پرانا رزلٹ کارڈ، تصویر یا پی ڈی ایف میں۔"]),
    card("answer", "check",
      ["Get an answer", "The school office checks your application and contacts you."],
      ["جواب پائیں", "اسکول کا دفتر آپ کی درخواست دیکھ کر آپ سے رابطہ کرے گا۔"]),
  ],
};

/** These can be hidden but not removed. `metaKey` is the older on/off switch. */
export const BUILT_IN_SECTIONS = [
  { id: "features", metaKey: "show_features", section: FEATURES },
  { id: "roles", metaKey: "show_roles", section: ROLES },
  { id: "admissions", metaKey: "show_admissions", section: ADMISSIONS },
] as const;
export type BuiltInSection = (typeof BUILT_IN_SECTIONS)[number]["id"];

export const isBuiltIn = (id: string) =>
  BUILT_IN_SECTIONS.some((item) => item.id === id);

export function jsonObject(value: Json | undefined): Record<string, Json | undefined> {
  return value && typeof value === "object" && !Array.isArray(value) ? value : {};
}

export function text(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function oneOf<Key extends string>(
  options: ReadonlyArray<{ key: Key }>,
  value: unknown,
  fallback: Key
) {
  return options.find(({ key }) => key === value)?.key ?? fallback;
}

function words(value: Json | undefined): SectionWords {
  const saved = jsonObject(value);
  return {
    label: text(saved.label),
    title: text(saved.title),
    text: text(saved.text),
    button: text(saved.button),
  };
}

function cards(value: Json | undefined): SectionCard[] {
  if (!Array.isArray(value)) return [];
  return value.slice(0, MAX_CARDS).flatMap((item, index) => {
    const saved = jsonObject(item);
    const ur = jsonObject(saved.ur);
    const title = text(saved.title);
    if (!title) return [];
    return {
      id: text(saved.id) || `card-${index}`,
      icon: oneOf(ICONS, saved.icon, "check"),
      title,
      text: text(saved.text),
      ur: { title: text(ur.title), text: text(ur.text) },
    };
  });
}

/**
 * Reads the saved sections. Sites saved before every part could be edited have
 * only their own sections: the built-in ones are added around them, as before.
 */
export function homeSections(
  value: Json | undefined,
  meta: Record<string, Json | undefined>
): HomeSection[] {
  const saved = (Array.isArray(value) ? value : [])
    .slice(0, MAX_SECTIONS)
    .flatMap((item, index): HomeSection[] => {
      const row = jsonObject(item);
      const own = words(item);
      if (!own.title) return [];
      return [
        {
          ...own,
          id: text(row.id) || `section-${index}`,
          kind: oneOf(SECTION_KINDS, row.kind, "text"),
          visible: row.visible !== false,
          layout: oneOf(SECTION_LAYOUTS, row.layout, "text"),
          imageUrl: text(row.imageUrl),
          cards: cards(row.cards),
          ur: words(row.ur),
        },
      ];
    });

  const missing = BUILT_IN_SECTIONS.filter(
    ({ id }) => !saved.some((section) => section.id === id)
  ).map(({ metaKey, section }) => ({
    ...section,
    visible: meta[metaKey] !== false,
  }));
  return [
    ...missing.filter(({ id }) => id !== "admissions"),
    ...saved,
    ...missing.filter(({ id }) => id === "admissions"),
  ];
}
