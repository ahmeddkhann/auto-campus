import "server-only";

import {
  labelOf,
  loadRecords,
  type RecordKind,
  type Row,
} from "@/lib/ai/tools/records";

/** Input fields that hold the id of something with a name. */
const REFERENCES: Record<string, RecordKind> = {
  student_id: "student",
  student_ids: "student",
  teacher_id: "teacher",
  class_id: "class",
  section_id: "section",
  subject_id: "subject",
  subject_ids: "subject",
  vehicle_id: "vehicle",
  student_fee_id: "student_fee",
  test_id: "test",
  exam_id: "exam",
  paper_id: "paper",
  document_id: "document",
};

const LABELS: Record<string, string> = {
  student_ids: "Students",
  subject_ids: "Subjects",
  student_fee_id: "Fee",
  fee_type: "Fee type",
  is_active: "In use",
  heroText: "Intro text",
  aboutText: "About text",
  contactEmail: "Contact email",
  contactPhone: "Contact phone",
  socialLinks: "Social links",
  show: "Home page parts",
  min_absent: "Absent days, at least",
  min_leave: "Leave days, at least",
  below_percent: "Below (%)",
  above_percent: "Above (%)",
  min_left: "Amount left, at least",
  marks_from: "Marks from",
  min_age: "Youngest age",
  max_age: "Oldest age",
  capacity: "Places",
  overdue: "Only past the due date",
  guardian_email: "Guardian's email",
  email_confirmed: "Email is confirmed",
  guardian_phone: "Guardian's phone",
  phone_confirmed: "Phone is confirmed",
};

export class UnknownRecord extends Error {}

function labelFor(field: string) {
  const words = field.replace(/_id$/, "").replaceAll("_", " ");
  return LABELS[field] ?? words[0].toUpperCase() + words.slice(1);
}

function isEmpty(value: unknown) {
  return (
    value === "" ||
    value === null ||
    value === undefined ||
    (Array.isArray(value) && value.length === 0)
  );
}

type Names = Map<string, string>;

function display(field: string, value: unknown, names: Names): string {
  if (isEmpty(value)) return "(empty)";
  if (field in REFERENCES) {
    return (Array.isArray(value) ? value : [value])
      .map((id) => names.get(`${REFERENCES[field]}:${id}`))
      .join(", ");
  }
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (Array.isArray(value)) {
    return value
      .map((item) =>
        item && typeof item === "object" ? summary(item as Row, names) : item
      )
      .join("; ");
  }
  if (typeof value === "object") return summary(value as Row, names);
  return String(value);
}

function summary(row: Row, names: Names) {
  return Object.entries(row)
    .filter(([, value]) => !isEmpty(value))
    .map(([field, value]) =>
      field in REFERENCES
        ? display(field, value, names)
        : `${labelFor(field).toLowerCase()}: ${display(field, value, names)}`
    )
    .join(", ");
}

/** Collects every id in the input, and checks that each one exists. */
async function loadNames(...inputs: Row[]) {
  const ids = new Map<RecordKind, Set<string>>();
  const collect = (row: Row) => {
    for (const [field, value] of Object.entries(row)) {
      const kind = REFERENCES[field];
      if (kind && !isEmpty(value)) {
        const set = ids.get(kind) ?? new Set<string>();
        for (const id of Array.isArray(value) ? value : [value]) {
          set.add(String(id));
        }
        ids.set(kind, set);
      } else if (Array.isArray(value)) {
        for (const item of value) {
          if (item && typeof item === "object") collect(item as Row);
        }
      }
    }
  };
  inputs.forEach(collect);

  const names: Names = new Map();
  await Promise.all(
    [...ids].map(async ([kind, set]) => {
      const rows = await loadRecords(kind, [...set]);
      for (const id of set) {
        const row = rows.get(id);
        if (!row) {
          throw new UnknownRecord(
            `There is no ${kind.replaceAll("_", " ")} with the id ${id}. Look it up first.`
          );
        }
        names.set(`${kind}:${id}`, labelOf(kind, row));
      }
    })
  );
  return names;
}

/**
 * Turns an input into lines a person can check. With `before`, each line also
 * shows the value that will be replaced. Ids are shown as names, and an id that
 * does not exist throws `UnknownRecord`.
 */
export async function describeInput(input: Row, before?: Row) {
  const { entries, ...fields } = input;
  const old = before
    ? Object.fromEntries(
        Object.keys(fields)
          .filter((field) => field in before)
          .map((field) => [field, before[field]])
      )
    : {};
  const names = await loadNames(input, old);
  return {
    details: Object.entries(fields).map(([field, value]) => ({
      label: labelFor(field),
      value: display(field, value, names),
      ...(before && { before: display(field, before[field], names) }),
    })),
    ...(Array.isArray(entries) && {
      items: entries.map((entry) => summary(entry as Row, names)),
    }),
  };
}
