import "server-only";

import { createSupabaseAdmin } from "@/lib/supabase/admin";

export type Row = Record<string, unknown>;

/** Follows a path such as "sections.classes.name" through joined rows. */
export function at(row: unknown, path: string): unknown {
  return path.split(".").reduce<unknown>((value, key) => {
    const item = Array.isArray(value) ? value[0] : value;
    return item && typeof item === "object" ? (item as Row)[key] : undefined;
  }, row);
}

export function textAt(row: unknown, path: string) {
  const value = at(row, path);
  return value === null || value === undefined ? "" : String(value);
}

export function money(value: unknown) {
  return Number(value).toLocaleString("en", { maximumFractionDigits: 2 });
}

const STUDENT = "students(full_name, roll_number)";
const studentName = (row: Row, path = "students.") =>
  `${textAt(row, `${path}full_name`)} (roll ${textAt(row, `${path}roll_number`)})`;
const sectionName = (row: Row, path = "") =>
  `${textAt(row, `${path}classes.name`)} ${textAt(row, `${path}name`)}`.trim();

/** How to load each kind of record, and what people call it. */
const RECORDS = {
  student: {
    table: "students",
    select: "*, sections(name, class_id, classes(name))",
    label: (row: Row) =>
      `${studentName(row, "")}, ${sectionName(at(row, "sections") as Row)}`,
  },
  teacher: {
    table: "teachers",
    select: "*, profiles(full_name, phone, email)",
    label: (row: Row) =>
      `${textAt(row, "profiles.full_name")} (${textAt(row, "employee_id")})`,
  },
  class: {
    table: "classes",
    select: "*",
    label: (row: Row) => textAt(row, "name"),
  },
  section: {
    table: "sections",
    select: "*, classes(name)",
    label: (row: Row) => sectionName(row),
  },
  subject: {
    table: "subjects",
    select: "*",
    label: (row: Row) => `${textAt(row, "name")} (${textAt(row, "code")})`,
  },
  support_staff: {
    table: "support_staff",
    select: "*",
    label: (row: Row) =>
      [textAt(row, "full_name"), textAt(row, "designation")]
        .filter(Boolean)
        .join(", "),
  },
  principal: {
    table: "principal",
    select: "*",
    label: (row: Row) => `${textAt(row, "full_name")}, principal`,
  },
  vehicle: {
    table: "vehicles",
    select: "*",
    label: (row: Row) => textAt(row, "name"),
  },
  fee_structure: {
    table: "fee_structures",
    select: "*, classes(name)",
    label: (row: Row) =>
      `Tuition fee of ${textAt(row, "classes.name")}, ${textAt(row, "academic_year")}: ${money(row.amount)}`,
  },
  student_fee: {
    table: "student_fees",
    select: `*, ${STUDENT}, fee_payments(amount_paid)`,
    label: (row: Row) =>
      `${studentName(row)}, ${textAt(row, "month")}/${textAt(row, "year")}: ${money(row.net_amount)} due, ${money(amountPaid(row))} paid`,
  },
  fine: {
    table: "student_fines",
    select: `*, ${STUDENT}`,
    label: (row: Row) =>
      `${studentName(row)}: ${money(row.amount)} for ${textAt(row, "reason")}`,
  },
  scholarship: {
    table: "student_scholarships",
    select: `*, ${STUDENT}`,
    label: (row: Row) =>
      `${studentName(row)}: ${money(row.scholarship_percent)}%, ${textAt(row, "academic_year")}`,
  },
  expense: {
    table: "maintenance_costs",
    select: "*",
    label: (row: Row) =>
      `${textAt(row, "title")}, ${textAt(row, "month")}/${textAt(row, "year")}: ${money(row.amount)}`,
  },
  head_teacher: {
    table: "section_head_teachers",
    select: "*, teachers(profiles(full_name)), sections(name, classes(name))",
    label: (row: Row) =>
      `${textAt(row, "teachers.profiles.full_name")}, ${textAt(row, "type")} head of ${sectionName(at(row, "sections") as Row)}`,
  },
  admission: {
    table: "admissions",
    select: "*, classes(name)",
    label: (row: Row) =>
      `${textAt(row, "student_name")}, applied for ${textAt(row, "classes.name")}`,
  },
  test: {
    table: "tests",
    select: "*, sections(name, classes(name)), subjects(name)",
    label: (row: Row) =>
      `${textAt(row, "title")}, ${textAt(row, "subjects.name")}, ${sectionName(at(row, "sections") as Row)}`,
  },
  document: {
    table: "school_documents",
    select: "*",
    label: (row: Row) => textAt(row, "title"),
  },
  paper: {
    table: "generated_papers",
    select: "*, sections(name, classes(name)), subjects(name)",
    label: (row: Row) =>
      `${textAt(row, "title")}, ${textAt(row, "subjects.name")}, ${sectionName(at(row, "sections") as Row)}`,
  },
  exam: {
    table: "exams",
    select: "*, sections(name, classes(name))",
    label: (row: Row) =>
      `${textAt(row, "title")}, ${sectionName(at(row, "sections") as Row)}`,
  },
} as const;

export type RecordKind = keyof typeof RECORDS;

export function amountPaid(fee: Row) {
  const payments = (fee.fee_payments ?? []) as { amount_paid: number }[];
  return payments.reduce((sum, { amount_paid }) => sum + Number(amount_paid), 0);
}

export function labelOf(kind: RecordKind, row: Row) {
  return RECORDS[kind].label(row);
}

export async function loadRecords(kind: RecordKind, ids: string[]) {
  const { table, select } = RECORDS[kind];
  const { data, error } = await createSupabaseAdmin()
    // Every kind has its own table and columns, which the types cannot follow.
    .from(table as "students")
    .select(select as "*")
    .in("id", [...new Set(ids)]);
  if (error) throw error;
  return new Map((data as Row[]).map((row) => [String(row.id), row]));
}

export async function loadRecord(kind: RecordKind, id: string) {
  return (await loadRecords(kind, [id])).get(id) ?? null;
}
