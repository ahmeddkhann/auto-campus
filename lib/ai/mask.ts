/**
 * Keeps personal details away from the AI provider. Names, phone numbers,
 * emails and addresses in tool results become labels such as "Student 1", and
 * the app puts the real values back in front of the person who may see them.
 *
 * No server imports: the chat uses `unmask` in the browser.
 */
export type MaskNames = Record<string, string>;

/** Result fields that hold personal details, and the label each one gets. */
const PRIVATE_FIELDS: Record<string, string> = {
  student: "Student",
  child: "Child",
  applicant: "Applicant",
  father: "Parent",
  mother: "Parent",
  teacher: "Teacher",
  employee: "Employee",
  principal: "Employee",
  email: "Email",
  guardian_email: "Email",
  phone: "Phone",
  guardian_phone: "Phone",
  address: "Address",
};

const LABEL = new RegExp(
  `\\b(?:${[...new Set(Object.values(PRIVATE_FIELDS))].join("|")}) \\d+\\b`,
  "g"
);

/** Replaces labels in a text with the real values. */
export function unmask(text: string, names: MaskNames) {
  return text.replace(LABEL, (label) =>
    Object.hasOwn(names, label) ? names[label] : label
  );
}

export class Mask {
  private labels = new Map<string, string>();
  private counts = new Map<string, number>();
  readonly names: MaskNames;

  /** Pass the names of earlier messages, so a label keeps its meaning. */
  constructor(names: MaskNames = {}) {
    this.names = names;
    for (const [label, value] of Object.entries(names)) {
      const [kind, number] = label.split(" ");
      this.labels.set(`${kind}:${value}`, label);
      this.counts.set(kind, Math.max(this.counts.get(kind) ?? 0, Number(number)));
    }
  }

  private label(kind: string, value: string) {
    const known = this.labels.get(`${kind}:${value}`);
    if (known) return known;
    const number = (this.counts.get(kind) ?? 0) + 1;
    const label = `${kind} ${number}`;
    this.counts.set(kind, number);
    this.labels.set(`${kind}:${value}`, label);
    this.names[label] = value;
    return label;
  }

  /** Replaces the personal details anywhere in a tool result. */
  hide(value: unknown, field = ""): unknown {
    if (Array.isArray(value)) return value.map((item) => this.hide(item, field));
    if (value && typeof value === "object") {
      return Object.fromEntries(
        Object.entries(value).map(([key, item]) => [key, this.hide(item, key)])
      );
    }
    return typeof value === "string" && value && Object.hasOwn(PRIVATE_FIELDS, field)
      ? this.label(PRIVATE_FIELDS[field], value)
      : value;
  }

  /** Replaces the values it already knows inside a text, longest first. */
  hideText(text: string) {
    return Object.entries(this.names)
      .sort(([, a], [, b]) => b.length - a.length)
      .reduce((hidden, [label, value]) => hidden.replaceAll(value, label), text);
  }

  /** Puts the real values back, also inside lists and objects. */
  reveal(value: unknown): unknown {
    if (typeof value === "string") return unmask(value, this.names);
    if (Array.isArray(value)) return value.map((item) => this.reveal(item));
    if (value && typeof value === "object") {
      return Object.fromEntries(
        Object.entries(value).map(([key, item]) => [key, this.reveal(item)])
      );
    }
    return value;
  }
}
