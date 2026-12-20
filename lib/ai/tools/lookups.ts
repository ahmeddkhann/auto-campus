import "server-only";

import { z } from "zod";

import {
  amountPaid,
  at,
  loadRecord,
  textAt,
  type Row,
} from "@/lib/ai/tools/records";
import type { Caller, ReadTool } from "@/lib/ai/tools/types";
import { getAiSettings } from "@/lib/dal/ai";
import * as admissionsDal from "@/lib/dal/admissions";
import * as attendanceDal from "@/lib/dal/attendance";
import { listClassesWithSections } from "@/lib/dal/classes";
import { listExamMarks, listExamsForTeacher, getExamForTeacher } from "@/lib/dal/exams";
import { listFeeStructures, listStudentFees } from "@/lib/dal/fees";
import { listFines } from "@/lib/dal/fines";
import { listMaintenanceCosts } from "@/lib/dal/maintenance";
import { listOwnDocuments } from "@/lib/dal/documents";
import {
  listOwnSalaryPayments,
  listSalaryBases,
  listSalaryPayments,
} from "@/lib/dal/salaries";
import { listScholarships } from "@/lib/dal/scholarships";
import {
  listSectionHeadTeachers,
  listSectionSubjects,
  listSectionTeachers,
} from "@/lib/dal/sections";
import { getPaper, listPapers } from "@/lib/dal/papers";
import { getPublicSite, getSiteSettings } from "@/lib/dal/settings";
import { getPrincipal, listSupportStaff } from "@/lib/dal/staff";
import {
  getStudentDetail,
  getStudentExamMarks,
  getStudentTestMarks,
} from "@/lib/dal/student-detail";
import { listStudents } from "@/lib/dal/students";
import { listSubjects } from "@/lib/dal/subjects";
import {
  isActiveHeadOfSection,
  listActiveHeadSections,
  listAssignedSubjects,
  listStudentsInAssignedSections,
} from "@/lib/dal/teacher-panel";
import { getTeacherIdByProfile, listTeachers } from "@/lib/dal/teachers";
import { getTestForTeacher, listTestMarks, listTestsForTeacher } from "@/lib/dal/tests";
import { listVehicles } from "@/lib/dal/vehicles";
import { Constants } from "@/lib/types/database";
import { audiencesFor, searchDocuments } from "@/lib/documents/search";
import { getFinancialReport } from "@/lib/reports/finance";
import { listFacts, LISTS, runList } from "@/lib/reports/lists";
import { findWeakTopics } from "@/lib/services/papers";
import { siteContentFromRow } from "@/lib/website/content";

/** Offered only while the admin has the documents switched on. */
export const DOCUMENT_TOOL = "search_school_documents";

const id = z.uuid();
const month = z.number().int().min(1).max(12).optional();
const year = z.number().int().min(2000).max(2100).optional();
const period = {
  from: z.iso.date().optional().describe("First day, YYYY-MM-DD"),
  to: z.iso.date().optional().describe("Last day, YYYY-MM-DD"),
};
const { admission_status, fee_status, student_status } = Constants.public.Enums;

/** More rows would only make the AI slower and less accurate. */
const MAX_ROWS = 100;

function read<S extends z.ZodObject>(
  tool: Omit<ReadTool, "kind" | "roles" | "input" | "run"> & {
    roles?: Caller["role"][];
    input: S;
    run: (caller: Caller, input: z.output<S>) => Promise<unknown>;
  }
): ReadTool {
  return { roles: ["admin"], ...tool, kind: "read" } as unknown as ReadTool;
}

function list(rows: unknown[]) {
  return rows.length > MAX_ROWS
    ? {
        total: rows.length,
        note: `Only the first ${MAX_ROWS} are shown. Narrow the search to see others.`,
        rows: rows.slice(0, MAX_ROWS),
      }
    : { total: rows.length, rows };
}

const notFound = (what: string) => ({ error: `${what} not found.` });

const sectionOf = (row: unknown, path: string) =>
  `${textAt(row, `${path}.classes.name`)} ${textAt(row, `${path}.name`)}`.trim();

function studentRow(row: unknown) {
  return {
    id: at(row, "id"),
    student: at(row, "full_name"),
    roll_number: at(row, "roll_number"),
    section: sectionOf(row, "sections"),
    section_id: at(row, "section_id"),
    status: at(row, "status"),
  };
}

function feeRow(row: Row) {
  const due = Number(row.net_amount);
  const paid = amountPaid(row);
  return {
    id: row.id,
    student: at(row, "students.full_name"),
    student_id: row.student_id,
    roll_number: at(row, "students.roll_number"),
    section: sectionOf(row, "students.sections"),
    type: row.vehicle_id ? "transport" : "tuition",
    month: row.month,
    year: row.year,
    due_date: row.due_date,
    amount: due,
    paid,
    left: Math.max(due - paid, 0),
    status: row.status,
  };
}

function testMark(row: Row) {
  return {
    test: at(row, "tests.title"),
    subject: at(row, "tests.subjects.name"),
    date: at(row, "tests.test_date"),
    marks: Number(row.obtained_marks),
    out_of: Number(at(row, "tests.total_marks")),
  };
}

function examMark(row: Row) {
  return {
    exam: at(row, "exams.title"),
    year: at(row, "exams.academic_year"),
    subject: at(row, "subjects.name"),
    marks: Number(row.obtained_marks),
    out_of: Number(row.total_marks),
  };
}

function countDays(rows: { status: string }[]) {
  const days = { present: 0, absent: 0, leave: 0 };
  for (const { status } of rows) days[status as keyof typeof days] += 1;
  const marked = rows.length;
  return {
    ...days,
    marked_days: marked,
    present_percent: marked ? Math.round((days.present / marked) * 1000) / 10 : null,
  };
}

async function studentResults(studentId: string) {
  const [tests, exams] = await Promise.all([
    getStudentTestMarks(studentId),
    getStudentExamMarks(studentId),
  ]);
  return {
    tests: (tests as Row[]).map(testMark),
    exams: (exams as Row[]).map(examMark),
  };
}

/** The asking teacher's id. Tools for teachers never take it from the AI. */
async function ownTeacherId(caller: Caller) {
  const teacherId =
    caller.role === "teacher" ? await getTeacherIdByProfile(caller.userId) : null;
  if (!teacherId) throw new Error("Your teacher details could not be found. Please ask the school office.");
  return teacherId;
}

const childInput = z.object({
  student_id: id.optional().describe("Needed when the parent has several children"),
});

/** The child a parent asks about: always one of their own. */
function childId(caller: Caller, asked?: string) {
  if (caller.role !== "parent") return null;
  if (asked) return caller.studentIds.includes(asked) ? asked : null;
  return caller.studentIds.length === 1 ? caller.studentIds[0] : null;
}

const WHICH_CHILD = {
  error: "Use list_my_children and ask the parent which child they mean.",
};

export const LOOKUP_TOOLS: ReadTool[] = [
  // People ----------------------------------------------------------------------
  read({
    name: "find_students",
    group: "people",
    description:
      "Finds students by name, email or roll number, class, section or status, and gives their ids.",
    input: z.object({
      search: z.string().optional(),
      class_id: id.optional(),
      section_id: id.optional(),
      status: z.enum(student_status).optional(),
    }),
    async run(_caller, { search, class_id, section_id, status }) {
      const rows = await listStudents({ search, classId: class_id });
      return list(
        rows
          .filter(
            (row) =>
              (!section_id || row.section_id === section_id) &&
              (!status || row.status === status)
          )
          .map(studentRow)
      );
    },
  }),
  read({
    name: "get_student",
    group: "people",
    description:
      "Shows one student: details, subjects, marks, attendance, unpaid fees and fines.",
    input: z.object({ student_id: id }),
    async run(_caller, { student_id }) {
      const row = (await getStudentDetail(student_id)) as Row | null;
      if (!row) return notFound("Student");
      const [results, days, fees, fines] = await Promise.all([
        studentResults(student_id),
        attendanceDal.listAttendanceOfStudent(student_id),
        listStudentFees({ studentId: student_id }),
        listFines({ studentId: student_id, paid: "unpaid" }),
      ]);
      return {
        ...studentRow(row),
        father: row.father_name,
        mother: row.mother_name,
        date_of_birth: row.date_of_birth,
        gender: row.gender,
        email: row.email,
        phone: row.phone,
        address: row.address,
        guardian_email: row.guardian_email,
        guardian_email_confirmed: Boolean(row.guardian_email_confirmed_at),
        guardian_phone: row.guardian_phone,
        guardian_phone_confirmed: Boolean(row.guardian_phone_confirmed_at),
        vehicle: at(row, "vehicles.name"),
        subjects: ((row.student_subjects ?? []) as Row[]).map((item) =>
          at(item, "subjects.name")
        ),
        attendance: countDays(days),
        ...results,
        unpaid_fees: (fees as Row[]).map(feeRow).filter((fee) => fee.left > 0),
        unpaid_fines: fines.map(({ id, amount, reason }) => ({ id, amount, reason })),
      };
    },
  }),
  read({
    name: "list_teachers",
    group: "people",
    description: "Lists teachers with their ids, sections, subjects and salary.",
    input: z.object({
      search: z.string().optional(),
      class_id: id.optional(),
      subject_id: id.optional(),
    }),
    async run(_caller, { search, class_id, subject_id }) {
      const rows = await listTeachers({
        search,
        classId: class_id,
        subjectId: subject_id,
      });
      return list(
        rows.map((row) => ({
          id: row.id,
          teacher: textAt(row, "profiles.full_name"),
          email: textAt(row, "profiles.email"),
          phone: textAt(row, "profiles.phone"),
          employee_id: row.employee_id,
          qualification: row.qualification,
          salary: Number(row.salary),
          sections: row.teacher_sections.map((item) => sectionOf(item, "sections")),
          subjects: [
            ...new Set(row.teacher_subjects.map((item) => textAt(item, "subjects.name"))),
          ],
        }))
      );
    },
  }),
  read({
    name: "list_staff",
    group: "people",
    description: "Lists the principal and the support staff with their ids.",
    input: z.object({ search: z.string().optional() }),
    async run(_caller, { search }) {
      const [principal, staff] = await Promise.all([
        getPrincipal(),
        // Characters with a meaning in the query are not part of any name.
        listSupportStaff(search?.replace(/[,()%*"\\]/g, " ")),
      ]);
      return {
        principal: principal && {
          principal: principal.full_name,
          email: principal.email,
          phone: principal.phone,
          qualification: principal.qualification,
          salary: Number(principal.salary),
        },
        support_staff: list(
          staff.map((row) => ({
            id: row.id,
            employee: row.full_name,
            designation: row.designation,
            phone: row.phone,
            salary: Number(row.salary),
          }))
        ),
      };
    },
  }),

  // Classes ---------------------------------------------------------------------
  read({
    name: "list_classes",
    group: "classes",
    description: "Lists all classes and sections with their ids.",
    input: z.object({}),
    async run() {
      return (await listClassesWithSections()).map((row) => ({
        id: row.id,
        class: row.name,
        min_age: row.min_age,
        max_age: row.max_age,
        sections: row.sections.map(({ id, name, capacity }) => ({ id, name, capacity })),
      }));
    },
  }),
  read({
    name: "get_section",
    group: "classes",
    description: "Shows the subjects, teachers and head teachers of a section.",
    input: z.object({ section_id: id }),
    async run(_caller, { section_id }) {
      const [subjects, teachers, heads] = await Promise.all([
        listSectionSubjects(section_id),
        listSectionTeachers(section_id),
        listSectionHeadTeachers(section_id),
      ]);
      return {
        subjects: subjects.map((row) => ({
          id: row.subject_id,
          name: textAt(row, "subjects.name"),
        })),
        teachers: (teachers as Row[]).map((row) => ({
          id: row.teacher_id,
          teacher: at(row, "teachers.profiles.full_name"),
          subjects: ((at(row, "teachers.teacher_subjects") ?? []) as Row[])
            .filter((item) => item.section_id === section_id)
            .map((item) => at(item, "subjects.name")),
        })),
        head_teachers: (heads as Row[]).map((row) => ({
          appointment_id: row.id,
          teacher_id: row.teacher_id,
          teacher: at(row, "teachers.profiles.full_name"),
          type: row.type,
          until: row.expires_at,
        })),
      };
    },
  }),
  read({
    name: "list_subjects",
    group: "classes",
    description: "Lists all subjects with their ids.",
    input: z.object({}),
    async run() {
      return list((await listSubjects()).map(({ id, name, code }) => ({ id, name, code })));
    },
  }),

  // Money -----------------------------------------------------------------------
  read({
    name: "list_tuition_fees",
    group: "money",
    description: "Lists the monthly tuition fee of each class with ids.",
    input: z.object({ academic_year: z.string().optional() }),
    async run(_caller, { academic_year }) {
      return list(
        (await listFeeStructures(academic_year)).map((row) => ({
          id: row.id,
          class: textAt(row, "classes.name"),
          class_id: row.class_id,
          academic_year: row.academic_year,
          amount: Number(row.amount),
        }))
      );
    },
  }),
  read({
    name: "list_student_fees",
    group: "money",
    description:
      "Lists students' fees with what was paid and what is left. `overdue` keeps only unpaid fees past their due date.",
    input: z.object({
      status: z.enum(fee_status).optional(),
      month,
      year,
      class_id: id.optional(),
      student_id: id.optional(),
      overdue: z.boolean().optional(),
    }),
    async run(_caller, { class_id, student_id, overdue, ...filters }) {
      const rows = await listStudentFees({
        ...filters,
        classId: class_id,
        studentId: student_id,
      });
      const today = new Date().toISOString().slice(0, 10);
      const fees = (rows as Row[])
        .map(feeRow)
        .filter((fee) => !overdue || (fee.left > 0 && String(fee.due_date) < today));
      return {
        total_amount: fees.reduce((sum, fee) => sum + fee.amount, 0),
        total_paid: fees.reduce((sum, fee) => sum + fee.paid, 0),
        total_left: fees.reduce((sum, fee) => sum + fee.left, 0),
        ...list(fees),
      };
    },
  }),
  read({
    name: "list_fines",
    group: "money",
    description: "Lists fines with their ids.",
    input: z.object({
      student_id: id.optional(),
      paid: z.enum(["paid", "unpaid"]).optional(),
    }),
    async run(_caller, { student_id, paid }) {
      return list(
        (await listFines({ studentId: student_id, paid })).map((row) => ({
          id: row.id,
          student: textAt(row, "students.full_name"),
          roll_number: textAt(row, "students.roll_number"),
          amount: Number(row.amount),
          reason: row.reason,
          paid: row.is_paid,
          date: row.created_at?.slice(0, 10),
        }))
      );
    },
  }),
  read({
    name: "list_scholarships",
    group: "money",
    description: "Lists scholarships with their ids.",
    input: z.object({
      academic_year: z.string().optional(),
      active_only: z.boolean().optional(),
    }),
    async run(_caller, { academic_year, active_only }) {
      const rows = await listScholarships({
        academicYear: academic_year,
        activeOnly: active_only,
      });
      return list(
        rows.map((row) => ({
          id: row.id,
          student: textAt(row, "students.full_name"),
          roll_number: textAt(row, "students.roll_number"),
          percent: Number(row.scholarship_percent),
          academic_year: row.academic_year,
          active: row.is_active,
        }))
      );
    },
  }),
  read({
    name: "list_salaries",
    group: "money",
    description:
      "Lists all employees with their ids and salary, and whether they were paid for a month.",
    input: z.object({
      month: z.number().int().min(1).max(12),
      year: z.number().int().min(2000).max(2100),
    }),
    async run(_caller, { month, year }) {
      const [{ teachers, staff, principal }, payments] = await Promise.all([
        listSalaryBases(),
        listSalaryPayments({ month, year }),
      ]);
      const paid = new Map(
        payments.map((row) => [
          `${row.employee_type}:${row.employee_id}`,
          Number(row.total_amount),
        ])
      );
      const entry = (type: string, row: { id: string; salary: number }, name: unknown) => ({
        employee_type: type,
        employee_id: row.id,
        employee: name,
        salary: Number(row.salary),
        paid: paid.get(`${type}:${row.id}`) ?? null,
      });
      return list([
        ...teachers.map((row) => entry("teacher", row, textAt(row, "profiles.full_name"))),
        ...staff.map((row) => entry("support_staff", row, row.full_name)),
        ...principal.map((row) => entry("principal", row, row.full_name)),
      ]);
    },
  }),
  read({
    name: "list_expenses",
    group: "money",
    description: "Lists recorded maintenance and running costs with their ids.",
    input: z.object({ month, year }),
    async run(_caller, filters) {
      const rows = await listMaintenanceCosts(filters);
      return {
        total_amount: rows.reduce((sum, row) => sum + Number(row.amount), 0),
        ...list(
          rows.map((row) => ({
            id: row.id,
            title: row.title,
            category: row.category,
            amount: Number(row.amount),
            month: row.month,
            year: row.year,
          }))
        ),
      };
    },
  }),
  read({
    name: "list_vehicles",
    group: "money",
    description: "Lists school vehicles with their ids and transport fee.",
    input: z.object({}),
    async run() {
      return list(
        (await listVehicles()).map((row) => ({
          id: row.id,
          name: row.name,
          registration_number: row.registration_number,
          capacity: row.capacity,
          monthly_fee: Number(row.monthly_fee),
          in_use: row.is_active,
        }))
      );
    },
  }),

  // Reports ---------------------------------------------------------------------
  read({
    name: "get_financial_report",
    group: "reports",
    description:
      "Gives income, spending, balance, unpaid fees and scholarships for a run of whole months, in total and by month.",
    input: z.object({
      from: z.string().describe("First month, YYYY-MM"),
      to: z.string().describe("Last month, YYYY-MM"),
    }),
    run: (_caller, input) => getFinancialReport(input),
  }),
  ...LISTS.map(({ name, description, input }) =>
    read({
      name,
      group: "reports",
      description,
      input,
      async run(_caller, filters) {
        const report = await runList(name, filters);
        return {
          filters: report.filters,
          facts: listFacts(report),
          ...list(report.rows),
        };
      },
    })
  ),

  // Admissions ------------------------------------------------------------------
  read({
    name: "list_admissions",
    group: "admissions",
    description: "Lists admission applications with their ids.",
    input: z.object({
      status: z.enum(admission_status).optional(),
      class_id: id.optional(),
    }),
    async run(_caller, { status, class_id }) {
      const rows = await admissionsDal.listAdmissions({ status, classId: class_id });
      return list(
        rows.map((row) => ({
          id: row.id,
          applicant: row.student_name,
          class: textAt(row, "classes.name"),
          class_id: row.class_id,
          date_of_birth: row.date_of_birth,
          previous_school: row.previous_school,
          documents: Array.isArray(row.documents) ? row.documents.length : 0,
          status: row.status,
          submitted: row.submitted_at.slice(0, 10),
        }))
      );
    },
  }),

  // School documents --------------------------------------------------------------
  read({
    name: DOCUMENT_TOOL,
    group: "documents",
    description:
      "Searches the documents the school uploaded, and for a teacher also their own documents, such as fee rules, transport, uniform, holidays and other rules. Returns the parts that fit best. They can still be about something else, so read them before you answer.",
    roles: ["admin", "teacher", "parent", "visitor", "automation"],
    input: z.object({
      questions: z
        .array(z.string().trim().min(2).max(300))
        .min(1)
        .max(3)
        .describe(
          "The question as a full sentence. When it is not in English, give it twice: as asked, and in English."
        ),
    }),
    async run(caller, { questions }) {
      if (!(await getAiSettings()).documents) {
        return { error: "The school does not use documents for answers." };
      }
      // Only who is asking decides this. Nothing in a message can change it.
      const found = await searchDocuments(
        questions,
        audiencesFor(caller.role),
        caller.role === "teacher" ? caller.userId : undefined
      ).catch((error) => {
        console.error("Searching documents for a chat failed:", error);
        return null;
      });
      if (!found) {
        return {
          error: "The documents could not be checked now. Say so, and do not guess what they say.",
        };
      }
      return {
        parts: found.map(({ title, date, text }) => ({ document: title, uploaded: date, text })),
      };
    },
  }),

  // Website ---------------------------------------------------------------------
  read({
    name: "get_website",
    group: "website",
    description: "Shows the texts, colours, links and switches of the public website.",
    input: z.object({}),
    async run() {
      return siteContentFromRow(await getSiteSettings());
    },
  }),
  read({
    name: "get_school_info",
    group: "family",
    description:
      "Gives the school's public information: name, about text, contact details and whether admissions are open.",
    roles: ["parent", "visitor", "automation"],
    input: z.object({}),
    async run() {
      const site = await getPublicSite();
      return {
        school: site.name,
        tagline: site.tagline,
        intro: site.heroText,
        about: site.aboutText,
        // Public details, so they are not hidden from the AI.
        contact: {
          school_email: site.contactEmail,
          school_phone: site.contactPhone,
          school_address: site.address,
        },
        more: site.sections
          .filter(({ visible }) => visible)
          .map(({ title, text, cards }) => ({
            title,
            text,
            points: cards.map((card) => ({ title: card.title, text: card.text })),
          })),
        classes: (await admissionsDal.listClassesForAdmission()).map(({ name }) => name),
        apply_for_admission: "On the Admissions page of the website",
      };
    },
  }),

  // A parent's children ---------------------------------------------------------
  read({
    name: "list_my_children",
    group: "family",
    description: "Lists the children of the parent who is asking.",
    roles: ["parent"],
    input: z.object({}),
    async run(caller) {
      const ids = caller.role === "parent" ? caller.studentIds : [];
      const rows = await Promise.all(ids.map((child) => loadRecord("student", child)));
      return rows
        .filter((row) => row !== null)
        .map((row) => ({
          student_id: row.id,
          child: row.full_name,
          class: sectionOf(row, "sections"),
        }));
    },
  }),
  read({
    name: "get_child_results",
    group: "family",
    description: "Shows the test and exam marks of the parent's child.",
    roles: ["parent"],
    input: childInput,
    async run(caller, { student_id }) {
      const child = childId(caller, student_id);
      return child ? studentResults(child) : WHICH_CHILD;
    },
  }),
  read({
    name: "get_child_attendance",
    group: "family",
    description:
      "Counts the present, absent and leave days of the parent's child, and lists the days missed.",
    roles: ["parent"],
    input: childInput.extend(period),
    async run(caller, { student_id, from, to }) {
      const child = childId(caller, student_id);
      if (!child) return WHICH_CHILD;
      const days = await attendanceDal.listAttendanceOfStudent(child, { from, to });
      return {
        ...countDays(days),
        missed: days
          .filter((day) => day.status !== "present")
          .slice(0, MAX_ROWS)
          .map(({ date, status }) => ({ date, status })),
      };
    },
  }),

  // A teacher's own work --------------------------------------------------------
  read({
    name: "get_my_classes",
    group: "teaching",
    description:
      "Shows the teacher's sections and subjects with ids, and the sections they head.",
    roles: ["teacher"],
    input: z.object({}),
    async run(caller) {
      const teacherId = await ownTeacherId(caller);
      const [subjects, heads] = await Promise.all([
        listAssignedSubjects(teacherId),
        listActiveHeadSections(teacherId),
      ]);
      return {
        teaches: subjects.map((row) => ({
          section_id: row.sectionId,
          section: `${row.className} ${row.sectionName}`,
          subject_id: row.subjectId,
          subject: row.subjectName,
        })),
        head_of: heads.map((row) => ({
          section_id: row.sectionId,
          section: `${row.className} ${row.sectionName}`,
        })),
      };
    },
  }),
  read({
    name: "find_my_students",
    group: "teaching",
    description: "Finds students in the teacher's own sections.",
    roles: ["teacher"],
    input: z.object({ section_id: id.optional(), search: z.string().optional() }),
    async run(caller, { section_id, search }) {
      const rows = await listStudentsInAssignedSections(await ownTeacherId(caller), {
        sectionId: section_id,
        search,
      });
      return list(rows.map(studentRow));
    },
  }),
  read({
    name: "list_my_papers",
    group: "teaching",
    description: "Lists the teacher's own papers with their ids.",
    roles: ["teacher"],
    input: z.object({}),
    async run(caller) {
      const rows = await listPapers(await ownTeacherId(caller));
      return list(
        rows.map((row) => ({
          paper_id: row.id,
          title: row.title,
          topic: row.topic,
          subject: textAt(row, "subjects.name"),
          section: sectionOf(row, "sections"),
          out_of: Number(row.total_marks),
          saved_as_test: row.test_id !== null,
        }))
      );
    },
  }),
  read({
    name: "get_my_paper",
    group: "teaching",
    description: "Shows the questions and answers of one of the teacher's own papers.",
    roles: ["teacher"],
    input: z.object({ paper_id: id }),
    async run(caller, { paper_id }) {
      const paper = await getPaper(paper_id, await ownTeacherId(caller));
      return paper
        ? { title: paper.title, questions: paper.questions }
        : notFound("Paper");
    },
  }),
  read({
    name: "get_weak_topics",
    group: "teaching",
    description:
      "Finds the students below 50% in a section and subject the teacher teaches, and the topics they struggle with.",
    roles: ["teacher"],
    input: z.object({ section_id: id, subject_id: id }),
    async run(caller, input) {
      if (caller.role !== "teacher") return notFound("Section");
      const result = await findWeakTopics(caller, input);
      return result.ok ? result.data : { error: result.error };
    },
  }),
  read({
    name: "list_my_tests",
    group: "teaching",
    description: "Lists the teacher's own tests and exams with their ids.",
    roles: ["teacher"],
    input: z.object({}),
    async run(caller) {
      const teacherId = await ownTeacherId(caller);
      const [tests, exams] = await Promise.all([
        listTestsForTeacher(teacherId),
        listExamsForTeacher(teacherId),
      ]);
      return {
        tests: list(
          tests.map((row) => ({
            test_id: row.id,
            title: row.title,
            subject: textAt(row, "subjects.name"),
            section: sectionOf(row, "sections"),
            section_id: row.section_id,
            date: row.test_date,
            out_of: Number(row.total_marks),
          }))
        ),
        exams: list(
          exams.map((row) => ({
            exam_id: row.id,
            title: row.title,
            section: sectionOf(row, "sections"),
            section_id: row.section_id,
            academic_year: row.academic_year,
          }))
        ),
      };
    },
  }),
  read({
    name: "get_my_marks",
    group: "teaching",
    description: "Shows the saved marks of one of the teacher's tests or exams.",
    roles: ["teacher"],
    input: z.object({ test_id: id.optional(), exam_id: id.optional() }),
    async run(caller, { test_id, exam_id }) {
      const teacherId = await ownTeacherId(caller);
      if (test_id && (await getTestForTeacher(test_id, teacherId))) {
        return list(
          (await listTestMarks(test_id)).map((row) => ({
            student_id: row.student_id,
            marks: Number(row.obtained_marks),
          }))
        );
      }
      if (exam_id && (await getExamForTeacher(exam_id, teacherId))) {
        return list(
          (await listExamMarks(exam_id)).map((row) => ({
            student_id: row.student_id,
            subject_id: row.subject_id,
            marks: Number(row.obtained_marks),
            out_of: Number(row.total_marks),
          }))
        );
      }
      return notFound("Test or exam");
    },
  }),
  read({
    name: "get_my_attendance",
    group: "teaching",
    description: "Shows the teacher's own attendance: the totals and the latest days.",
    roles: ["teacher"],
    input: z.object(period),
    async run(caller, { from, to }) {
      const rows = await attendanceDal.listTeacherAttendanceHistory({
        teacherId: await ownTeacherId(caller),
        from,
        to,
      });
      return {
        ...countDays(rows),
        days: rows.slice(0, MAX_ROWS).map(({ date, status }) => ({ date, status })),
      };
    },
  }),
  read({
    name: "get_section_attendance",
    group: "teaching",
    description:
      "Shows for each student of a section how many days they were present, absent and on leave, and which days they missed. Only for a section the teacher heads. Give the same day twice to see one day.",
    roles: ["teacher"],
    input: z.object({ section_id: id, ...period }),
    async run(caller, { section_id, from, to }) {
      if (!(await isActiveHeadOfSection(await ownTeacherId(caller), section_id))) {
        return { error: "Only the head teacher of this section can see its attendance." };
      }
      const rows = await attendanceDal.listStudentAttendanceHistory({
        sectionId: section_id,
        from,
        to,
      });
      const byStudent = Map.groupBy(rows, (row) => row.student_id);
      return list(
        [...byStudent].map(([student_id, days]) => ({
          student_id,
          student: textAt(days[0], "students.full_name"),
          ...countDays(days),
          missed: days
            .filter(({ status }) => status !== "present")
            .slice(0, 31)
            .map(({ date, status }) => `${date}: ${status}`),
        }))
      );
    },
  }),
  read({
    name: "list_my_documents",
    group: "teaching",
    description:
      "Lists the documents the teacher uploaded under My documents, with their ids. Only ready ones can be used.",
    roles: ["teacher"],
    input: z.object({}),
    async run(caller) {
      if (caller.role !== "teacher") return notFound("Document");
      return list(
        (await listOwnDocuments(caller.userId)).map(({ id, title, status }) => ({
          document_id: id,
          title,
          ready: status === "ready",
        }))
      );
    },
  }),
  read({
    name: "get_my_salary",
    group: "teaching",
    description: "Lists the teacher's own salary payments.",
    roles: ["teacher"],
    input: z.object({}),
    async run(caller) {
      return list(
        (await listOwnSalaryPayments(await ownTeacherId(caller))).map((row) => ({
          month: row.month,
          year: row.year,
          salary: Number(row.base_salary),
          bonus: Number(row.bonus),
          total: Number(row.total_amount),
        }))
      );
    },
  }),
];
