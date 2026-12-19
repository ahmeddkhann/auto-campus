/**
 * The fixed words of the public website, in English and Urdu. What an admin
 * can change is in lib/website/content.ts.
 */

export const LANGUAGES = [
  { key: "en", label: "English", dir: "ltr" },
  { key: "ur", label: "اردو", dir: "rtl" },
] as const;
export type Language = (typeof LANGUAGES)[number]["key"];

export const dirOf = (lang: Language) => (lang === "ur" ? "rtl" : "ltr");

/** The address of a public page in a language: Urdu pages start with /ur. */
export function pathIn(lang: Language, path: string) {
  if (lang === "en") return path;
  return path === "/" ? "/ur" : `/ur${path.replace(/^\/(?=#)/, "")}`;
}

/** The same page in the other language, for the language button. */
export function otherLanguagePath(lang: Language, pathname: string) {
  if (lang === "en") return pathIn("ur", pathname);
  return pathname.replace(/^\/ur(?=\/|$)/, "") || "/";
}

const en = {
  home: "Home",
  admission: "Admission",
  about: "About us",
  signIn: "Sign in",
  openMenu: "Open menu",
  closeMenu: "Close menu",
  social: "Social media",
  footer: "Footer",
  openMap: "Open in Google Maps",
  aboutTitle: (name: string) => `About ${name}`,
  step: (n: number) => `Step ${n}`,
  preview: {
    title: "Today's attendance",
    class: "Class 5 · Section A",
    saved: "Saved",
    present: "Present",
    leave: "On leave",
    names: ["Ayesha K.", "Bilal A.", "Fatima R.", "Hamza S."],
    fees: "Fees paid",
    month: "This month",
    admission: "New application received",
  },
  form: {
    title: "Apply for admission",
    intro:
      "Fill in this form to apply for your child. The school office will check it and contact you.",
    required: "Boxes with a star (*) must be filled in.",
    student: "Student's name",
    email: "Your email",
    phone: "Your phone number",
    father: "Father's name",
    mother: "Mother's name",
    birth: "Date of birth",
    gender: "Gender",
    choose: "Choose",
    male: "Male",
    female: "Female",
    other: "Other",
    class: "Class you want to join",
    chooseClass: "Choose a class",
    previous: "Previous school",
    address: "Home address",
    documents: "Documents (you can also bring them later)",
    documentsHint: (count: number) =>
      `A birth certificate or old report card. Up to ${count} files, as a photo or PDF, 10 MB each.`,
    send: "Send application",
    sending: "Sending… please keep this page open",
    closed: "There are no classes to apply for right now. Please contact the school office.",
  },
  chat: {
    button: "Ask us",
    title: (name: string) => `Ask ${name}`,
    intro:
      "Ask anything about the school. To ask about your own child's results and attendance, first show that you are the guardian.",
    examples: [
      "How do I apply for admission?",
      "How can I contact the school?",
      "How did my child do in the last tests?",
    ],
    opening: "Opening…",
    working: "Working on it…",
    write: "Write a message",
    send: "Send",
    stop: "Stop",
    close: "Close chat",
    restart: "Start a new chat",
    noAnswer: "There was no answer. Please ask again.",
    careful: "AI can make mistakes. Please check important details.",
    askAbout: "You can ask about",
    leave: "Sign out",
    askChild: "Ask about my child",
    codeSent:
      "If the roll number is right and the school has confirmed the guardian's email, a code is on its way. It works for 10 minutes.",
    codeInfo: "We send a code to the guardian's email that the school has on file.",
    code: "Code from the email",
    roll: "Your child's roll number",
    wait: "Please wait…",
    checkCode: "Check code",
    sendCode: "Send code",
    newCode: "Ask for a new code",
    cancel: "Cancel",
  },
};

export type SiteWordList = typeof en;

const ur: SiteWordList = {
  home: "صفحۂ اول",
  admission: "داخلہ",
  about: "ہمارے بارے میں",
  signIn: "لاگ ان",
  openMenu: "مینیو کھولیں",
  closeMenu: "مینیو بند کریں",
  social: "سوشل میڈیا",
  footer: "صفحے کا نچلا حصہ",
  openMap: "گوگل میپس میں دیکھیں",
  aboutTitle: (name) => `${name} کے بارے میں`,
  step: (n) => `مرحلہ ${n}`,
  preview: {
    title: "آج کی حاضری",
    class: "کلاس 5 · سیکشن A",
    saved: "محفوظ",
    present: "حاضر",
    leave: "چھٹی پر",
    names: ["عائشہ", "بلال", "فاطمہ", "حمزہ"],
    fees: "ادا شدہ فیس",
    month: "اس مہینے",
    admission: "داخلے کی نئی درخواست",
  },
  form: {
    title: "داخلے کی درخواست",
    intro:
      "اپنے بچے کے داخلے کے لیے یہ فارم بھریں۔ اسکول کا دفتر اسے دیکھ کر آپ سے رابطہ کرے گا۔",
    required: "ستارے (*) والے خانے بھرنا ضروری ہے۔",
    student: "طالب علم کا نام",
    email: "آپ کا ای میل",
    phone: "آپ کا فون نمبر",
    father: "والد کا نام",
    mother: "والدہ کا نام",
    birth: "تاریخِ پیدائش",
    gender: "جنس",
    choose: "منتخب کریں",
    male: "لڑکا",
    female: "لڑکی",
    other: "دیگر",
    class: "کس کلاس میں داخلہ چاہیے",
    chooseClass: "کلاس منتخب کریں",
    previous: "پچھلا اسکول",
    address: "گھر کا پتہ",
    documents: "کاغذات (آپ بعد میں بھی لا سکتے ہیں)",
    documentsHint: (count) =>
      `پیدائش کا سرٹیفکیٹ یا پرانا رزلٹ کارڈ۔ زیادہ سے زیادہ ${count} فائلیں، تصویر یا پی ڈی ایف، ہر ایک 10 ایم بی تک۔`,
    send: "درخواست بھیجیں",
    sending: "بھیجی جا رہی ہے… براہِ کرم یہ صفحہ کھلا رکھیں",
    closed: "فی الحال داخلے کے لیے کوئی کلاس دستیاب نہیں۔ براہِ کرم اسکول کے دفتر سے رابطہ کریں۔",
  },
  chat: {
    button: "ہم سے پوچھیں",
    title: (name) => `${name} سے پوچھیں`,
    intro:
      "اسکول کے بارے میں کچھ بھی پوچھیں۔ اپنے بچے کے نتائج اور حاضری کے لیے پہلے تصدیق کریں کہ آپ اس کے سرپرست ہیں۔",
    examples: [
      "داخلے کی درخواست کیسے دوں؟",
      "اسکول سے رابطہ کیسے کروں؟",
      "پچھلے ٹیسٹ میں میرے بچے کی کارکردگی کیسی رہی؟",
    ],
    opening: "کھل رہا ہے…",
    working: "جواب تیار ہو رہا ہے…",
    write: "پیغام لکھیں",
    send: "بھیجیں",
    stop: "روکیں",
    close: "چیٹ بند کریں",
    restart: "نئی چیٹ شروع کریں",
    noAnswer: "کوئی جواب نہیں ملا۔ براہِ کرم دوبارہ پوچھیں۔",
    careful: "اے آئی سے غلطی ہو سکتی ہے۔ اہم باتوں کی تصدیق ضرور کریں۔",
    askAbout: "آپ ان کے بارے میں پوچھ سکتے ہیں:",
    leave: "لاگ آؤٹ",
    askChild: "اپنے بچے کے بارے میں پوچھیں",
    codeSent:
      "اگر رول نمبر درست ہے اور اسکول نے سرپرست کے ای میل کی تصدیق کی ہوئی ہے تو کوڈ بھیج دیا گیا ہے۔ یہ 10 منٹ تک کام کرے گا۔",
    codeInfo: "ہم سرپرست کے اس ای میل پر کوڈ بھیجتے ہیں جو اسکول کے پاس درج ہے۔",
    code: "ای میل میں آیا ہوا کوڈ",
    roll: "آپ کے بچے کا رول نمبر",
    wait: "براہِ کرم انتظار کریں…",
    checkCode: "کوڈ چیک کریں",
    sendCode: "کوڈ بھیجیں",
    newCode: "نیا کوڈ منگوائیں",
    cancel: "واپس",
  },
};

export const SITE_TEXT: Record<Language, SiteWordList> = { en, ur };

/** Messages that come from the server, which always answers in English. */
const MESSAGES: Array<[RegExp, string]> = [
  [/^Application sent/, "آپ کی درخواست بھیج دی گئی ہے۔ اسکول کا دفتر جلد اسے دیکھے گا۔"],
  [/^Please fill in the student's name/, "براہِ کرم طالب علم کا نام لکھیں۔"],
  [/full email address/, "براہِ کرم پورا ای میل لکھیں، جیسے name@example.com"],
  [/^Please choose a class/, "براہِ کرم کلاس منتخب کریں۔"],
  [/^You can add at most (\d+) documents/, "آپ زیادہ سے زیادہ $1 فائلیں لگا سکتے ہیں۔"],
  [/^"(.+)" (?:must be|could not be opened)/, "فائل \"$1\" نہیں لگ سکی۔ براہِ کرم JPG، PNG، WebP یا PDF فائل چنیں۔"],
  [/^"(.+)" is larger than 10 MB/, "فائل \"$1\" دس ایم بی سے بڑی ہے۔"],
  [/upload your documents/, "آپ کے کاغذات اپ لوڈ نہیں ہو سکے۔ براہِ کرم دوبارہ کوشش کریں۔"],
  [/no connection/i, "انٹرنیٹ کا رابطہ نہیں ہے۔ براہِ کرم دوبارہ کوشش کریں۔"],
  [/^Please enter the roll number/, "براہِ کرم رول نمبر لکھیں۔"],
  [/too many/, "آپ نے بہت زیادہ بار کوشش کی ہے۔ براہِ کرم ایک گھنٹے بعد دوبارہ کوشش کریں۔"],
  [/^This code no longer works/, "یہ کوڈ اب کام نہیں کرتا۔ براہِ کرم نیا کوڈ منگوائیں۔"],
  [/^This code is not right. You have (\d+)/, "یہ کوڈ درست نہیں۔ آپ کے پاس $1 کوششیں باقی ہیں۔"],
  [/switched off/, "چیٹ اس وقت بند ہے۔"],
  [/^This chat has become too long/, "یہ چیٹ بہت لمبی ہو گئی ہے۔ براہِ کرم نئی چیٹ شروع کریں۔"],
  [/characters or fewer/, "آپ کا پیغام بہت لمبا ہے۔ براہِ کرم اسے مختصر کریں۔"],
  [/limit/i, "اس وقت بہت زیادہ سوالات آ رہے ہیں۔ براہِ کرم بعد میں کوشش کریں۔"],
];

/** Says a server message in the visitor's language. */
export function sayIn(lang: Language, message: string) {
  if (lang === "en") return message;
  for (const [pattern, translated] of MESSAGES) {
    const match = message.match(pattern);
    if (match) return translated.replace("$1", () => match[1] ?? "");
  }
  return "کچھ غلط ہو گیا۔ براہِ کرم دوبارہ کوشش کریں۔";
}
