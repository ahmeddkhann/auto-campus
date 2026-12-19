import "server-only";

import { z } from "zod";

import { describeInput } from "@/lib/ai/tools/preview";
import { amountPaid, at, textAt, type Row } from "@/lib/ai/tools/records";
import { listAdmissions } from "@/lib/dal/admissions";
import { getTeacherAttendanceReport } from "@/lib/dal/attendance";
import { listStudentFees } from "@/lib/dal/fees";
import { listFines } from "@/lib/dal/fines";
import { listScholarships } from "@/lib/dal/scholarships";
import { listStudents } from "@/lib/dal/students";
import { listTeachers } from "@/lib/dal/teachers";
import { sumMoney } from "@/lib/reports/finance";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { allRows } from "@/lib/supabase/all-rows";
import { Constants } from "@/lib/types/database";

export type ListRow = Record<string, string | number | null>;

export type ListReport = {
  title: string;
  /** The filters that were used, in words, so a person can check them. */
  filters: { label: string; value: string }[];
  columns: { key: string; label: string; money?: boolean }[];
  rows: ListRow[];
};

type ListDefinition = {
  name: string;
  title: string;
  description: string;
  input: z.ZodObject;
  columns: Record<string, string>;
  rows: (input: Record<string, unknown>) => Promise<ListRow[]>;
};

const id = z.uuid();
const { admission_status, student_status } = Constants.public.Enums;
const period = {
  from: z.iso.date().optional().describe("First day, YYYY-MM-DD"),
  to: z.iso.date().optional().describe("Last day, YYYY-MM-DD"),
};
const place = { class_id: id.optional(), section_id: id.optional() };
const percent = z.number().min(0).max(100).optional();
const STUDENT =
  "students!inner(id, full_name, roll_number, section_id, sections(name, class_id, classes(name)))";
const STUDENT_COLUMNS = {
  student: "Student",
  roll_number: "Roll number",
  section: "Class",
};

function define<S extends z.ZodObject>(
  definition: Omit<ListDefinition, "input" | "rows"> & {
    input: S;
    rows: (input: z.output<S>) => Promise<ListRow[]>;
  }
) {
  return definition as unknown as ListDefinition;
}

const share = (part: number, whole: number) =>
  whole ? Math.round((part / whole) * 1000) / 10 : 0;

/** Compares without the rounding, so 49.96% counts as below 50%. */
const isBelow = (part: number, whole: number, limit?: number) =>
  limit === undefined || part * 100 < limit * whole;
const isAbove = (part: number, whole: number, limit?: number) =>
  limit === undefined || part * 100 > limit * whole;

const inRange = (day: string, { from, to }: { from?: string; to?: string }) =>
  (!from || day >= from) && (!to || day <= to);

/** A student from a joined row, with the columns every student list has. */
function studentOf(row: unknown) {
  return {
    student_id: textAt(row, "id"),
    student: textAt(row, "full_name"),
    roll_number: textAt(row, "roll_number"),
    section: `${textAt(row, "sections.classes.name")} ${textAt(row, "sections.name")}`.trim(),
  };
}

const isIn = (
  student: unknown,
  { class_id, section_id }: { class_id?: string; section_id?: string }
) =>
  (!class_id || at(student, "sections.class_id") === class_id) &&
  (!section_id || at(student, "section_id") === section_id);

const byStudent = (a: ListRow, b: ListRow) =>
  String(a.section).localeCompare(String(b.section), "en", { numeric: true }) ||
  String(a.student).localeCompare(String(b.student));

/** Groups rows by student, in one pass. */
function groupByStudent<T>(rows: T[], studentOfRow: (row: T) => unknown) {
  const groups = new Map<string, { student: unknown; rows: T[] }>();
  for (const row of rows) {
    const student = studentOfRow(row);
    const key = textAt(student, "id");
    const group = groups.get(key) ?? { student, rows: [] };
    group.rows.push(row);
    groups.set(key, group);
  }
  return [...groups.values()];
}

async function marksOf(subjectId?: string) {
  const supabase = createSupabaseAdmin();
  const testQuery = supabase
    .from("test_marks")
    .select(
      `obtained_marks, tests!inner(total_marks, test_date, created_at, subject_id), ${STUDENT}`
    )
    .order("id");
  const examQuery = supabase
    .from("exam_marks")
    .select(`obtained_marks, total_marks, created_at, subject_id, ${STUDENT}`)
    .order("id");
  const [tests, exams] = await Promise.all([
    allRows((first, last) => testQuery.range(first, last)),
    allRows((first, last) => examQuery.range(first, last)),
  ]);
  const day = (value: unknown) => String(value ?? "").slice(0, 10);
  return [
    ...(tests as Row[]).map((row) => ({
      kind: "tests",
      student: row.students,
      subject: at(row, "tests.subject_id"),
      day: day(at(row, "tests.test_date") ?? at(row, "tests.created_at")),
      marks: Number(row.obtained_marks),
      outOf: Number(at(row, "tests.total_marks")),
    })),
    ...(exams as Row[]).map((row) => ({
      kind: "exams",
      student: row.students,
      subject: row.subject_id,
      day: day(row.created_at),
      marks: Number(row.obtained_marks),
      outOf: Number(row.total_marks),
    })),
  ].filter((mark) => !subjectId || mark.subject === subjectId);
}

/** The lists the school can ask for. The AI picks one and fills in filters. */
export const LISTS: ListDefinition[] = [
  define({
    name: "report_teacher_attendance",
    title: "Teacher attendance",
    description:
      "Lists teachers with their present, absent and leave days in a period. `min_absent` keeps those absent on at least that many days, so \"more than 3\" is 4.",
    input: z.object({
      ...period,
      min_absent: z.number().int().min(1).optional(),
      min_leave: z.number().int().min(1).optional(),
    }),
    columns: { teacher: "Teacher", employee_id: "Employee ID", present: "Present", absent: "Absent", leave: "Leave" },
    rows: async ({ min_absent = 0, min_leave = 0, ...range }) =>
      (await getTeacherAttendanceReport(range))
        .filter((row) => row.absent >= min_absent && row.leave >= min_leave)
        .map(({ teacherId, name, employeeId, present, absent, leave }) => ({
          teacher_id: teacherId, teacher: name, employee_id: employeeId, present, absent, leave,
        }))
        .sort((a, b) => b.absent - a.absent),
  }),
  define({
    name: "report_student_attendance",
    title: "Student attendance",
    description:
      "Lists students with their attendance in a period. `below_percent` keeps those present on less than that share of the marked days. Students without any marked day are not listed.",
    input: z.object({
      ...place,
      ...period,
      below_percent: percent,
      min_absent: z.number().int().min(1).optional(),
    }),
    columns: { ...STUDENT_COLUMNS, present: "Present", absent: "Absent", leave: "Leave", percent: "Present (%)" },
    async rows({ below_percent, min_absent = 0, from, to, ...where }) {
      let query = createSupabaseAdmin()
        .from("student_attendance")
        .select(`status, ${STUDENT}`);
      if (from) query = query.gte("date", from);
      if (to) query = query.lte("date", to);
      const sorted = query.order("id");
      const rows = await allRows((first, last) => sorted.range(first, last));
      return groupByStudent(
        (rows as Row[]).filter((row) => isIn(row.students, where)),
        (row) => row.students
      )
        .map(({ student, rows: days }) => {
          const count = (status: string) =>
            days.filter((row) => row.status === status).length;
          const present = count("present");
          return {
            ...studentOf(student),
            present,
            absent: count("absent"),
            leave: count("leave"),
            percent: share(present, days.length),
          };
        })
        .filter(
          (row) =>
            row.absent >= min_absent &&
            isBelow(row.present, row.present + row.absent + row.leave, below_percent)
        )
        .sort((a, b) => a.percent - b.percent);
    },
  }),
  define({
    name: "report_student_marks",
    title: "Student marks",
    description:
      "Lists students with their overall percentage in tests, exams or both, for all subjects or one. `below_percent` and `above_percent` keep only those under or over it. Students without marks are not listed.",
    input: z.object({
      ...place,
      subject_id: id.optional(),
      ...period,
      marks_from: z.enum(["tests", "exams"]).optional().describe("Leave out for both"),
      below_percent: percent,
      above_percent: percent,
    }),
    columns: { ...STUDENT_COLUMNS, counted: "Tests and exams", marks: "Marks", out_of: "Out of", percent: "Percentage" },
    async rows({ subject_id, marks_from, below_percent, above_percent, from, to, ...where }) {
      const marks = (await marksOf(subject_id)).filter(
        (mark) =>
          (!marks_from || mark.kind === marks_from) &&
          inRange(mark.day, { from, to }) &&
          isIn(mark.student, where)
      );
      return groupByStudent(marks, (mark) => mark.student)
        .map(({ student, rows }) => {
          const obtained = sumMoney(rows.map((mark) => mark.marks));
          const outOf = sumMoney(rows.map((mark) => mark.outOf));
          return {
            ...studentOf(student),
            counted: rows.length,
            marks: obtained,
            out_of: outOf,
            percent: share(obtained, outOf),
          };
        })
        .filter(
          (row) =>
            isBelow(row.marks, row.out_of, below_percent) &&
            isAbove(row.marks, row.out_of, above_percent)
        )
        .sort((a, b) => a.percent - b.percent);
    },
  }),
  define({
    name: "report_unpaid_fees",
    title: "Unpaid fees",
    description:
      "Lists students who still owe fees, with the total left. `overdue` counts only fees past their due date, which is what a fee defaulter is.",
    input: z.object({
      ...place,
      overdue: z.boolean().optional(),
      min_left: z.number().min(0).optional(),
    }),
    columns: { ...STUDENT_COLUMNS, fees: "Unpaid fees", left: "Amount left", oldest: "Oldest due date" },
    async rows({ overdue, min_left = 0, ...where }) {
      const today = new Date().toISOString().slice(0, 10);
      const open = ((await listStudentFees()) as Row[])
        .map((row) => ({
          student: row.students,
          due: String(row.due_date ?? ""),
          left: sumMoney([Number(row.net_amount), -amountPaid(row)]),
        }))
        .filter(
          (fee) =>
            fee.left > 0 &&
            (!overdue || (fee.due !== "" && fee.due < today)) &&
            isIn(fee.student, where)
        );
      return groupByStudent(open, (fee) => fee.student)
        .map(({ student, rows }) => ({
          ...studentOf(student),
          fees: rows.length,
          left: sumMoney(rows.map((fee) => fee.left)),
          oldest: rows.map((fee) => fee.due).filter(Boolean).sort()[0] ?? null,
        }))
        .filter((row) => row.left >= min_left)
        .sort((a, b) => b.left - a.left);
    },
  }),
  define({
    name: "report_students",
    title: "Students",
    description: "Lists students by class, section, status, gender, transport or scholarship.",
    input: z.object({
      ...place,
      status: z.enum(student_status).optional(),
      gender: z.enum(["male", "female"]).optional(),
      uses_transport: z.boolean().optional(),
      has_scholarship: z.boolean().optional(),
    }),
    columns: { ...STUDENT_COLUMNS, status: "Status" },
    async rows({ status, gender, uses_transport, has_scholarship, ...where }) {
      const [students, scholarships] = await Promise.all([
        listStudents(),
        has_scholarship === undefined ? [] : listScholarships({ activeOnly: true }),
      ]);
      const holders = new Set(scholarships.map((row) => textAt(row, "students.id")));
      return students
        .filter(
          (row) =>
            isIn(row, where) &&
            (!status || row.status === status) &&
            (!gender || row.gender?.trim().toLowerCase() === gender) &&
            (uses_transport === undefined || Boolean(row.vehicle_id) === uses_transport) &&
            (has_scholarship === undefined || holders.has(row.id) === has_scholarship)
        )
        .map((row) => ({ ...studentOf(row), status: row.status }))
        .sort(byStudent);
    },
  }),
  define({
    name: "report_teachers",
    title: "Teachers",
    description: "Lists teachers with their sections and subjects, by class or subject.",
    input: z.object({ class_id: id.optional(), subject_id: id.optional() }),
    columns: { teacher: "Teacher", employee_id: "Employee ID", sections: "Sections", subjects: "Subjects" },
    rows: async ({ class_id, subject_id }) =>
      (await listTeachers({ classId: class_id, subjectId: subject_id })).map((row) => ({
        teacher_id: row.id,
        teacher: textAt(row, "profiles.full_name"),
        employee_id: row.employee_id,
        sections: row.teacher_sections
          .map((item) => `${textAt(item, "sections.classes.name")} ${textAt(item, "sections.name")}`)
          .join(", "),
        subjects: [...new Set(row.teacher_subjects.map((item) => textAt(item, "subjects.name")))].join(", "),
      })),
  }),
  define({
    name: "report_fines",
    title: "Fines",
    description: "Lists students with their fines in a period, paid or unpaid.",
    input: z.object({ ...period, paid: z.enum(["paid", "unpaid"]).optional() }),
    columns: { student: "Student", roll_number: "Roll number", fines: "Fines", amount: "Amount" },
    async rows({ paid, ...range }) {
      const fines = (await listFines({ paid })).filter((row) =>
        inRange((row.created_at ?? "").slice(0, 10), range)
      );
      return groupByStudent(fines, (row) => row.students)
        .map(({ student, rows }) => ({
          student_id: textAt(student, "id"),
          student: textAt(student, "full_name"),
          roll_number: textAt(student, "roll_number"),
          fines: rows.length,
          amount: sumMoney(rows.map((row) => row.amount)),
        }))
        .sort((a, b) => b.amount - a.amount);
    },
  }),
  define({
    name: "report_admissions",
    title: "Admission applications",
    description: "Lists admission applications by status, class and date.",
    input: z.object({
      class_id: id.optional(),
      status: z.enum(admission_status).optional(),
      ...period,
    }),
    columns: { applicant: "Applicant", class: "Class", previous_school: "Previous school", documents: "Documents", status: "Status", submitted: "Submitted" },
    rows: async ({ class_id, status, ...range }) =>
      (await listAdmissions({ status, classId: class_id }))
        .filter((row) => inRange(row.submitted_at.slice(0, 10), range))
        .map((row) => ({
          admission_id: row.id,
          applicant: row.student_name,
          class: textAt(row, "classes.name"),
          previous_school: row.previous_school,
          documents: Array.isArray(row.documents) ? row.documents.length : 0,
          status: row.status,
          submitted: row.submitted_at.slice(0, 10),
        })),
  }),
];

/** Runs a list. Wrong filters throw, so nobody gets a list they did not mean. */
export async function runList(name: string, given: unknown): Promise<ListReport> {
  const list = LISTS.find((item) => item.name === name);
  if (!list) throw new Error(`Unknown list ${name}`);
  const input = list.input.strict().parse(given);
  const [{ details }, rows] = await Promise.all([
    describeInput(input),
    list.rows(input),
  ]);
  return {
    title: list.title,
    filters: details.map(({ label, value }) => ({ label, value })),
    columns: Object.entries(list.columns).map(([key, label]) => ({
      key,
      label,
      money: key === "left" || key === "amount",
    })),
    rows,
  };
}

/** Figures about a whole list, so the AI never has to count or add. */
export function listFacts({ columns, rows }: ListReport) {
  const facts: Record<string, unknown> = { rows_in_list: rows.length };
  for (const { key, label } of columns) {
    const values = rows.map((row) => row[key]);
    if (!rows.length || !values.every((value) => typeof value === "number")) continue;
    const numbers = values as number[];
    const total = sumMoney(numbers);
    facts[label] = {
      // Adding up percentages would mean nothing.
      ...(key !== "percent" && { total }),
      average: Math.round((total / numbers.length) * 10) / 10,
      lowest: numbers.reduce((a, b) => Math.min(a, b)),
      highest: numbers.reduce((a, b) => Math.max(a, b)),
    };
  }
  return facts;
}
