import "server-only";

import { z } from "zod";

import { describeInput } from "@/lib/ai/tools/preview";
import { outOfReach } from "@/lib/ai/tools/teacher-reach";
import {
  amountPaid,
  labelOf,
  loadRecord,
  money,
  textAt,
  type RecordKind,
  type Row,
} from "@/lib/ai/tools/records";
import type {
  ChangeTool,
  Prepared,
  Secret,
  Service,
  ToolGroup,
} from "@/lib/ai/tools/types";
import { listTeachersForAttendance } from "@/lib/dal/attendance";
import { listSalaryBases, listSalaryPayments } from "@/lib/dal/salaries";
import { planReminders } from "@/lib/fees/reminders";
import { getSiteSettings } from "@/lib/dal/settings";
import { isActiveHeadOfSection, listActiveStudentsInSection } from "@/lib/dal/teacher-panel";
import * as admissions from "@/lib/services/admissions";
import * as attendance from "@/lib/services/attendance";
import * as classes from "@/lib/services/classes";
import { fail, type Actor } from "@/lib/services/core";
import * as exams from "@/lib/services/exams";
import * as fees from "@/lib/services/fees";
import * as fines from "@/lib/services/fines";
import * as guardians from "@/lib/services/guardians";
import * as maintenance from "@/lib/services/maintenance";
import * as papers from "@/lib/services/papers";
import * as profile from "@/lib/services/profile";
import * as salaries from "@/lib/services/salaries";
import * as scholarships from "@/lib/services/scholarships";
import * as sections from "@/lib/services/sections";
import * as staff from "@/lib/services/staff";
import * as students from "@/lib/services/students";
import * as subjects from "@/lib/services/subjects";
import { teacherIdOf } from "@/lib/services/teacher";
import * as teachers from "@/lib/services/teachers";
import * as tests from "@/lib/services/tests";
import * as vehicles from "@/lib/services/vehicles";
import * as website from "@/lib/services/website";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { siteContentFromRow } from "@/lib/website/content";
import { NO_WORDS } from "@/lib/website/home-sections";
import {
  approveAdmissionSchema,
  rejectAdmissionSchema,
  submitAdmissionSchema,
} from "@/validations/admission";
import { attendanceStatusSchema } from "@/validations/attendance";
import {
  admissionRulesSchema,
  sectionSchema,
  sectionUpdateSchema,
} from "@/validations/class";
import { bulkExamMarksSchema, createExamSchema } from "@/validations/exam";
import {
  feePaymentSchema,
  feeStructureSchema,
  generateFeesSchema,
} from "@/validations/fee";
import { imposeFineSchema } from "@/validations/fine";
import { createMaintenanceSchema } from "@/validations/maintenance";
import { profileUpdateSchema } from "@/validations/profile";
import { processSalariesSchema } from "@/validations/salary";
import { grantScholarshipSchema } from "@/validations/scholarship";
import * as sectionRules from "@/validations/section";
import { principalSchema, supportStaffSchema } from "@/validations/staff";
import {
  createStudentSchema,
  guardianContactSchema,
  studentSubjectsSchema,
} from "@/validations/student";
import { subjectSchema } from "@/validations/subject";
import { createTeacherSchema, updateTeacherSchema } from "@/validations/teacher";
import {
  bulkTestMarksSchema,
  createTestSchema,
  updateTestSchema,
} from "@/validations/test";
import {
  generatePaperSchema,
  marksOfMix,
  QUESTION_TYPES,
  updatePaperSchema,
  type Mix,
} from "@/lib/papers/questions";
import { vehicleSchema } from "@/validations/vehicle";

const id = z.uuid();
const date = z.iso.date().describe("YYYY-MM-DD");
const capacity = z.number().int().positive().optional();
const FOREVER = "This cannot be undone.";

type Input = Record<string, unknown>;

function without(input: Input, field: string): Input {
  return Object.fromEntries(
    Object.entries(input).filter(([name]) => name !== field)
  );
}

type Definition = {
  name: string;
  group: ToolGroup;
  description: string;
  service: Service;
  input: z.ZodObject;
  roles?: ("admin" | "teacher")[];
  /** Title of the preview. */
  title: string;
  warning?: string | ((input: Input) => Promise<string | undefined>);
  secret?: Secret;
  /** Works out the final input, for tools that accept a shortcut. */
  expand?: (actor: Actor, input: Input) => Promise<Input | { error: string }>;
};

/** A tool that hands its input to the shared function as it is. */
function change(definition: Definition): ChangeTool {
  const { title, warning, expand, roles = ["admin"], ...rest } = definition;
  return {
    ...rest,
    kind: "change",
    roles,
    async prepare(actor, given): Promise<Prepared> {
      const problem = actor.role === "teacher" && (await outOfReach(actor, given));
      if (problem) return { error: problem };
      const input = expand ? await expand(actor, given) : given;
      if (typeof input.error === "string") return { error: input.error };
      const described = await describeInput(input);
      const note =
        typeof warning === "function" ? await warning(input) : warning;
      return {
        input,
        preview: { title, ...described, ...(note && { warning: note }) },
      };
    },
    run: (actor, input) => definition.service(actor, input as never),
  };
}

/** A tool that only needs to know which record, such as Delete. */
function act(
  definition: Omit<Definition, "input" | "expand"> & {
    record: RecordKind;
    input?: z.ZodObject;
  }
): ChangeTool {
  const { record, title, ...rest } = definition;
  const tool = change({ ...rest, title, input: rest.input ?? z.object({ id }) });
  return {
    ...tool,
    async prepare(actor, input) {
      const row = await loadRecord(record, String(input.id));
      if (!row) return { error: notFound(record, input.id) };
      const prepared = await tool.prepare(actor, without(input, "id"));
      if ("error" in prepared) return prepared;
      return {
        input,
        preview: {
          ...prepared.preview,
          title: `${title}: ${labelOf(record, row)}`,
        },
      };
    },
  };
}

/**
 * A tool that changes some fields of a record. The shared functions replace the
 * whole record, so the fields that were not given are filled in from the saved
 * one at the moment it runs.
 */
function update(
  definition: Omit<Definition, "input" | "expand" | "warning" | "secret"> & {
    record: RecordKind;
    /** The fields that can be changed. */
    fields: z.ZodObject;
    /** The saved record as a full input for the shared function. */
    saved: (row: Row) => Input;
  }
): ChangeTool {
  const { record, fields, saved, title, service, ...rest } = definition;
  return {
    ...rest,
    kind: "change",
    service,
    roles: rest.roles ?? ["admin"],
    input: fields.partial().extend({ id }),
    async prepare(_actor: Actor, input: Input): Promise<Prepared> {
      const row = await loadRecord(record, String(input.id));
      if (!row) return { error: notFound(record, input.id) };
      const changes = without(input, "id");
      if (Object.keys(changes).length === 0) {
        return { error: "Say which fields to change." };
      }
      return {
        input,
        preview: {
          title: `${title}: ${labelOf(record, row)}`,
          ...(await describeInput(changes, saved(row))),
        },
      };
    },
    async run(actor: Actor, input: Input) {
      const row = await loadRecord(record, String(input.id));
      if (!row) return fail("This record no longer exists.");
      return service(actor, { ...saved(row), ...input } as never);
    },
  };
}

function notFound(kind: RecordKind, value: unknown) {
  return `There is no ${kind.replaceAll("_", " ")} with the id ${value}. Look it up first.`;
}

/** Copies columns that have the same name in the record and the input. */
const columns =
  (...names: string[]) =>
  (row: Row): Input =>
    Object.fromEntries(names.map((name) => [name, row[name] ?? ""]));

/** "Everyone is present, except..." becomes one entry per person. */
function everyEntry(
  people: string[],
  key: "teacher_id" | "student_id",
  { everyone, entries = [] }: { everyone?: string; entries?: Input[] }
): Input[] | { error: string } {
  const given = new Map(entries.map((entry) => [String(entry[key]), entry]));
  if (given.size !== entries.length) {
    return { error: "The same person is listed twice." };
  }
  if (!everyone) {
    return entries.length
      ? entries
      : { error: "Say who to mark, or set `everyone`." };
  }
  if (people.length === 0) return { error: "There is nobody to mark." };
  const rest = people.filter((person) => !given.has(person));
  return [...entries, ...rest.map((person) => ({ [key]: person, status: everyone }))];
}

const attendanceEntry = { status: attendanceStatusSchema, remarks: z.string().max(500).optional() };
const everyone = attendanceStatusSchema
  .optional()
  .describe("Marks everybody who is not in `entries`");

const studentFields = createStudentSchema.extend({
  date_of_birth: date.optional(),
});
const vehicleFields = vehicleSchema.extend({ capacity });
const testFields = createTestSchema.extend({ test_date: date.optional() });

export const CHANGE_TOOLS: ChangeTool[] = [
  // People ----------------------------------------------------------------------
  change({
    name: "create_student",
    group: "people",
    title: "Add a student",
    description: "Adds a student to a section and emails them a welcome message.",
    service: students.createStudent,
    input: studentFields,
  }),
  update({
    name: "update_student",
    group: "people",
    title: "Change a student",
    description: "Changes some details of a student. Give only the fields to change.",
    service: students.updateStudent,
    record: "student",
    fields: studentFields,
    saved: columns(
      "full_name", "email", "roll_number", "father_name", "mother_name",
      "date_of_birth", "gender", "address", "phone", "section_id", "status",
      "vehicle_id"
    ),
  }),
  change({
    name: "change_subjects_of_students",
    group: "people",
    title: "Change the subjects of students",
    description:
      "Gives subjects to the listed students, or takes them away. Their other subjects stay. For a whole section, use set_section_subjects.",
    service: students.changeSubjectsOfStudents,
    input: studentSubjectsSchema.extend({
      student_ids: z.array(id).min(1).max(100),
      subject_ids: z.array(id).min(1),
    }),
  }),
  act({
    name: "delete_student",
    group: "people",
    title: "Delete a student",
    description: "Deletes a student. To keep the history, set the status to inactive instead.",
    service: students.deleteStudent,
    record: "student",
    warning: FOREVER,
  }),
  guardianContactTool(),
  change({
    name: "create_teacher",
    group: "people",
    title: "Add a teacher",
    description:
      "Adds a teacher with a login. The admin types the password when confirming; never ask for it in the chat.",
    service: teachers.createTeacher,
    input: createTeacherSchema.omit({ password: true }),
    secret: { field: "password", label: "Password for the teacher", minLength: 6 },
    warning: "The teacher gets an email with their login details.",
  }),
  update({
    name: "update_teacher",
    group: "people",
    title: "Change a teacher",
    description: "Changes some details of a teacher. Passwords cannot be changed here.",
    service: teachers.updateTeacher,
    record: "teacher",
    fields: updateTeacherSchema.omit({ id: true, password: true }),
    saved: (row) => ({
      ...columns("employee_id", "qualification", "salary")(row),
      full_name: textAt(row, "profiles.full_name"),
      phone: textAt(row, "profiles.phone"),
    }),
  }),
  act({
    name: "delete_teacher",
    group: "people",
    title: "Delete a teacher",
    description: "Deletes a teacher, their login and their assignments.",
    service: teachers.deleteTeacher,
    record: "teacher",
    warning: FOREVER,
  }),
  change({
    name: "create_support_staff",
    group: "people",
    title: "Add support staff",
    description: "Adds a support staff member, such as a guard or a driver.",
    service: staff.createSupportStaff,
    input: supportStaffSchema,
  }),
  update({
    name: "update_support_staff",
    group: "people",
    title: "Change support staff",
    description: "Changes some details of a support staff member.",
    service: staff.updateSupportStaff,
    record: "support_staff",
    fields: supportStaffSchema,
    saved: columns("full_name", "phone", "designation", "salary"),
  }),
  act({
    name: "delete_support_staff",
    group: "people",
    title: "Delete support staff",
    description: "Deletes a support staff member.",
    service: staff.deleteSupportStaff,
    record: "support_staff",
    warning: FOREVER,
  }),
  savePrincipalTool(),

  // Classes ---------------------------------------------------------------------
  change({
    name: "create_section",
    group: "classes",
    title: "Add a section",
    description: "Adds a section to a class.",
    service: classes.createSection,
    input: sectionSchema,
  }),
  update({
    name: "update_section",
    group: "classes",
    title: "Change a section",
    description: "Changes the details of a section.",
    service: classes.updateSection,
    record: "section",
    fields: sectionUpdateSchema.omit({ id: true }),
    saved: columns("name"),
  }),
  change({
    name: "set_admission_rules",
    group: "classes",
    title: "Set admission rules",
    description:
      "Sets the ages a class is for and the places in its sections. Null removes a rule. What is left out stays as it is.",
    service: classes.saveAdmissionRules,
    input: z.object(admissionRulesSchema.shape),
  }),
  act({
    name: "delete_section",
    group: "classes",
    title: "Delete a section",
    description: "Deletes a section that is no longer used.",
    service: classes.deleteSection,
    record: "section",
    warning: FOREVER,
  }),
  change({
    name: "set_section_subjects",
    group: "classes",
    title: "Set the subjects of a section",
    description:
      "Replaces the full list of subjects of a section. Include the subjects that stay.",
    service: sections.updateSectionSubjects,
    input: sectionRules.sectionSubjectsSchema.extend({ subject_ids: z.array(id) }),
    warning:
      "Subjects that are not listed are removed from the section, its teachers and its students.",
  }),
  change({
    name: "assign_teacher",
    group: "classes",
    title: "Assign a teacher to a section",
    description:
      "Assigns a teacher to a section and replaces the subjects they teach there.",
    service: sections.assignTeacherToSection,
    input: sectionRules.assignTeacherToSectionSchema.extend({
      subject_ids: z.array(id),
    }),
  }),
  change({
    name: "unassign_teacher",
    group: "classes",
    title: "Remove a teacher from a section",
    description: "Removes a teacher from a section, also as its head teacher.",
    service: sections.removeTeacherFromSection,
    input: sectionRules.removeTeacherFromSectionSchema,
  }),
  change({
    name: "appoint_head_teacher",
    group: "classes",
    title: "Appoint a permanent head teacher",
    description: "Makes a teacher the permanent head of a section they teach.",
    service: sections.appointPermanentHeadTeacher,
    input: sectionRules.appointPermanentHeadSchema,
    warning: "Replaces the section's current permanent head teacher, if any.",
  }),
  change({
    name: "appoint_temporary_head_teacher",
    group: "classes",
    title: "Appoint a temporary head teacher",
    description: "Makes a teacher the head of a section for a few days.",
    service: sections.appointTemporaryHeadTeacher,
    input: sectionRules.appointTemporaryHeadSchema,
  }),
  act({
    name: "remove_head_teacher",
    group: "classes",
    title: "Remove a head teacher",
    description: "Ends a head teacher appointment. Takes the id of the appointment.",
    service: sections.removeHeadTeacher,
    record: "head_teacher",
  }),
  change({
    name: "create_subject",
    group: "classes",
    title: "Add a subject",
    description: "Adds a subject.",
    service: subjects.createSubject,
    input: subjectSchema,
  }),
  update({
    name: "update_subject",
    group: "classes",
    title: "Change a subject",
    description: "Changes the name or code of a subject.",
    service: subjects.updateSubject,
    record: "subject",
    fields: subjectSchema,
    saved: columns("name", "code"),
  }),
  act({
    name: "delete_subject",
    group: "classes",
    title: "Delete a subject",
    description: "Deletes a subject.",
    service: subjects.deleteSubject,
    record: "subject",
    warning: FOREVER,
  }),

  // Money -----------------------------------------------------------------------
  change({
    name: "create_tuition_fee",
    group: "money",
    title: "Set a tuition fee",
    description: "Sets the monthly tuition fee of a class for an academic year.",
    service: fees.createFeeStructure,
    input: feeStructureSchema,
  }),
  update({
    name: "update_tuition_fee",
    group: "money",
    title: "Change a tuition fee",
    description: "Changes a tuition fee. Fees that were already generated stay the same.",
    service: fees.updateFeeStructure,
    record: "fee_structure",
    fields: feeStructureSchema,
    saved: columns("class_id", "fee_type", "amount", "academic_year"),
  }),
  act({
    name: "delete_tuition_fee",
    group: "money",
    title: "Delete a tuition fee",
    description: "Deletes the tuition fee of a class for a year.",
    service: fees.deleteFeeStructure,
    record: "fee_structure",
    warning: FOREVER,
  }),
  change({
    name: "generate_fees",
    group: "money",
    title: "Generate monthly fees",
    description:
      "Creates the tuition and transport fees of a month for the active students of one class (`class_id`) or of the whole school. Fees that already exist are skipped. list_tuition_fees shows the academic years.",
    service: fees.generateStudentFees,
    input: generateFeesSchema.extend({ due_date: date }),
    warning: async ({ class_id }) =>
      class_id ? undefined : "This is for every class in the school.",
  }),
  feeRemindersTool(),
  change({
    name: "record_fee_payment",
    group: "money",
    title: "Record a fee payment",
    description: "Records money received for one student fee.",
    service: fees.recordFeePayment,
    input: feePaymentSchema.extend({ payment_date: date }),
    async warning({ student_fee_id, amount_paid }) {
      const fee = await loadRecord("student_fee", String(student_fee_id));
      const left = fee ? Number(fee.net_amount) - amountPaid(fee) : 0;
      return Number(amount_paid) > left
        ? `This is more than the ${money(Math.max(left, 0))} that is still due.`
        : undefined;
    },
  }),
  change({
    name: "impose_fine",
    group: "money",
    title: "Impose a fine",
    description: "Gives a student a fine.",
    service: fines.imposeFine,
    input: imposeFineSchema,
  }),
  act({
    name: "mark_fine_paid",
    group: "money",
    title: "Mark a fine as paid",
    description: "Marks a fine as paid.",
    service: fines.markFinePaid,
    record: "fine",
  }),
  change({
    name: "grant_scholarship",
    group: "money",
    title: "Grant a scholarship",
    description: "Gives a student a percentage off the tuition fee for an academic year.",
    service: scholarships.grantScholarship,
    input: grantScholarshipSchema,
  }),
  act({
    name: "deactivate_scholarship",
    group: "money",
    title: "End a scholarship",
    description: "Ends an active scholarship.",
    service: scholarships.deactivateScholarship,
    record: "scholarship",
  }),
  paySalariesTool(),
  change({
    name: "record_expense",
    group: "money",
    title: "Record an expense",
    description: "Records a maintenance or running cost.",
    service: maintenance.createMaintenanceCost,
    input: createMaintenanceSchema,
  }),
  update({
    name: "update_expense",
    group: "money",
    title: "Change an expense",
    description: "Changes a recorded expense.",
    service: maintenance.updateMaintenanceCost,
    record: "expense",
    fields: createMaintenanceSchema,
    saved: columns("title", "description", "amount", "month", "year", "category"),
  }),
  act({
    name: "delete_expense",
    group: "money",
    title: "Delete an expense",
    description: "Deletes a recorded expense.",
    service: maintenance.deleteMaintenanceCost,
    record: "expense",
    warning: FOREVER,
  }),
  change({
    name: "create_vehicle",
    group: "money",
    title: "Add a vehicle",
    description: "Adds a school vehicle with its monthly transport fee.",
    service: vehicles.createVehicle,
    input: vehicleFields,
  }),
  update({
    name: "update_vehicle",
    group: "money",
    title: "Change a vehicle",
    description: "Changes a vehicle or its monthly transport fee.",
    service: vehicles.updateVehicle,
    record: "vehicle",
    fields: vehicleFields,
    saved: (row) => ({
      ...columns("name", "registration_number", "capacity", "monthly_fee")(row),
      is_active: row.is_active,
    }),
  }),
  act({
    name: "delete_vehicle",
    group: "money",
    title: "Delete a vehicle",
    description: "Deletes a vehicle.",
    service: vehicles.deleteVehicle,
    record: "vehicle",
    warning: FOREVER,
  }),

  // Attendance ------------------------------------------------------------------
  change({
    name: "mark_teacher_attendance",
    group: "attendance",
    title: "Mark teacher attendance",
    description:
      "Marks teachers present, absent or on leave for a day. Use `everyone` for all teachers and `entries` for the exceptions.",
    service: attendance.saveTeacherAttendance,
    input: z.object({
      date,
      everyone,
      entries: z.array(z.object({ teacher_id: id, ...attendanceEntry })).optional(),
    }),
    async expand(_actor, input) {
      const teacherIds = input.everyone
        ? (await listTeachersForAttendance()).map((teacher) => teacher.id)
        : [];
      const entries = everyEntry(teacherIds, "teacher_id", input);
      return "error" in entries ? entries : { date: input.date, entries };
    },
    warning: "Replaces marks already saved for that day.",
  }),

  // Admissions ------------------------------------------------------------------
  change({
    name: "create_admission",
    group: "admissions",
    title: "Add an admission application",
    description:
      "Adds an application for a family, for example one received on paper. Documents cannot be attached here.",
    service: Object.assign(
      (_actor: Actor, input: never) => admissions.submitAdmission(input, []),
      { wraps: admissions.submitAdmission }
    ),
    input: submitAdmissionSchema.extend({ date_of_birth: date.optional() }),
  }),
  act({
    name: "approve_admission",
    group: "admissions",
    title: "Approve an application",
    description:
      "Approves a pending application and creates the student in a section of the class applied for.",
    service: admissions.approveAdmission,
    record: "admission",
    input: approveAdmissionSchema,
  }),
  act({
    name: "reject_admission",
    group: "admissions",
    title: "Reject an application",
    description: "Rejects a pending application with a reason.",
    service: admissions.rejectAdmission,
    record: "admission",
    input: rejectAdmissionSchema,
  }),

  // Website and profile ---------------------------------------------------------
  updateWebsiteTool(),
  updateProfileTool(),

  // A teacher's own work --------------------------------------------------------
  change({
    name: "create_test",
    group: "teaching",
    title: "Create a test",
    description: "Creates a test for a section and subject the teacher teaches.",
    service: tests.createTest,
    roles: ["teacher"],
    input: testFields,
  }),
  updateTestTool(),
  createPaperTool(),
  change({
    name: "save_test_marks",
    group: "teaching",
    title: "Save test marks",
    description: "Saves students' marks for one of the teacher's tests.",
    service: tests.saveTestMarks,
    roles: ["teacher"],
    input: bulkTestMarksSchema,
  }),
  change({
    name: "update_paper",
    group: "teaching",
    title: "Change a paper",
    description:
      "Replaces the title and all questions of one of the teacher's own papers. Read it first with get_my_paper.",
    service: papers.updatePaper,
    roles: ["teacher"],
    input: updatePaperSchema,
  }),
  change({
    name: "save_paper_as_test",
    group: "teaching",
    title: "Save a paper as a test",
    description: "Makes a test from one of the teacher's own papers, so that marks can be entered.",
    service: papers.savePaperAsTest,
    roles: ["teacher"],
    input: z.object({ paper_id: id, test_date: date.optional() }),
  }),
  change({
    name: "delete_paper",
    group: "teaching",
    title: "Delete a paper",
    warning: FOREVER,
    description: "Deletes one of the teacher's own papers. A test made from it stays.",
    service: papers.deletePaper,
    roles: ["teacher"],
    input: z.object({ paper_id: id }),
  }),
  change({
    name: "create_exam",
    group: "teaching",
    title: "Create an exam",
    description: "Creates an exam for a section the teacher teaches.",
    service: exams.createExam,
    roles: ["teacher"],
    input: createExamSchema.extend({ academic_year: z.string().max(20).optional() }),
  }),
  change({
    name: "save_exam_marks",
    group: "teaching",
    title: "Save exam marks",
    description: "Saves students' marks for one of the teacher's exams.",
    service: exams.saveExamMarks,
    roles: ["teacher"],
    input: bulkExamMarksSchema,
  }),
  change({
    name: "mark_student_attendance",
    group: "teaching",
    title: "Mark student attendance",
    description:
      "Marks a section's students for a day. Only its head teacher may do this. Use `everyone` for the whole section and `entries` for the exceptions.",
    service: attendance.saveStudentAttendance,
    roles: ["teacher"],
    input: z.object({
      date,
      section_id: id,
      everyone,
      entries: z.array(z.object({ student_id: id, ...attendanceEntry })).optional(),
    }),
    async expand(actor, input) {
      const sectionId = String(input.section_id);
      const teacherId = await teacherIdOf(actor);
      if (!teacherId || !(await isActiveHeadOfSection(teacherId, sectionId))) {
        return { error: "Only the head teacher of this section can mark attendance." };
      }
      const studentIds = input.everyone
        ? (await listActiveStudentsInSection(sectionId)).map(({ id }) => id)
        : [];
      const entries = everyEntry(studentIds, "student_id", input);
      return "error" in entries
        ? entries
        : { date: input.date, section_id: sectionId, entries };
    },
    warning: "Replaces marks already saved for that day.",
  }),
];

// Tools that need more than the helpers above -------------------------------------

function guardianContactTool(): ChangeTool {
  return {
    kind: "change",
    name: "set_guardian_contact",
    group: "people",
    description:
      "Saves the email or phone of a student's guardian. Set email_confirmed or phone_confirmed only when the person says the school has checked that it belongs to the guardian. Phones need a country code, such as +923001234567.",
    roles: ["admin"],
    service: guardians.saveGuardianContact,
    input: guardianContactSchema,
    async prepare(_actor, given) {
      const parsed = guardianContactSchema.safeParse(given);
      if (!parsed.success) return { error: z.prettifyError(parsed.error) };
      const { student_id, ...input } = parsed.data;
      const row = await loadRecord("student", student_id);
      if (!row) return { error: notFound("student", student_id) };
      const before = {
        guardian_email: row.guardian_email,
        email_confirmed: Boolean(row.guardian_email_confirmed_at),
        guardian_phone: row.guardian_phone,
        phone_confirmed: Boolean(row.guardian_phone_confirmed_at),
      };
      // A new value is not confirmed unless the person says so.
      const changes: Input = { ...input };
      if (input.guardian_email !== undefined && input.guardian_email !== (row.guardian_email ?? "")) {
        changes.email_confirmed ??= false;
      }
      if (input.guardian_phone !== undefined && input.guardian_phone !== (row.guardian_phone ?? "")) {
        changes.phone_confirmed ??= false;
      }
      return (
        nothingToChange(changes) ?? {
          input: { student_id, ...changes },
          preview: {
            title: `Change the guardian contact: ${labelOf("student", row)}`,
            ...(await describeInput(changes, before)),
            ...(Boolean(changes.email_confirmed || changes.phone_confirmed) && {
              warning:
                "Whoever has a confirmed email or phone can see this child's marks and attendance. Please make sure it belongs to the guardian.",
            }),
          },
        }
      );
    },
    run: guardians.saveGuardianContact,
  };
}

/** The confirmed input names the exact fees, so nobody else can be emailed. */
function feeRemindersTool(): ChangeTool {
  return {
    kind: "change",
    name: "send_fee_reminders",
    group: "money",
    description:
      "Emails the parents of all students with overdue fees (fee defaulters), or only those of one class or one student. It finds them itself. Parents reminded in the last 7 days, or without a confirmed email, are left out.",
    roles: ["admin"],
    service: fees.sendFeeReminders,
    input: z.object({ class_id: id.optional(), student_id: id.optional() }),
    async prepare(_actor, input) {
      const plan = await planReminders({
        classId: input.class_id as string | undefined,
        studentId: input.student_id as string | undefined,
      });
      if ("error" in plan) return plan;
      const { parents, waiting, noEmail, reminded } = plan;
      if (parents.length === 0) {
        return {
          error: `There is nobody to email. Students with overdue fees but no confirmed guardian email: ${noEmail.length}. Already reminded in the last 7 days: ${reminded.length}.`,
        };
      }
      const notes = [
        noEmail.length > 0 &&
          `Left out, no confirmed guardian email: ${noEmail.join("; ")}.`,
        reminded.length > 0 &&
          `Left out, already reminded in the last 7 days: ${reminded.join("; ")}.`,
        waiting > 0 && `${waiting} more parent(s) have to wait for the next run.`,
      ].filter(Boolean);
      return {
        input: {
          student_fee_ids: parents.flatMap((parent) =>
            parent.fees.map((fee) => fee.id)
          ),
        },
        preview: {
          title: "Email fee reminders",
          details: [
            { label: "Parents", value: String(parents.length) },
            {
              label: "Total overdue",
              value: money(parents.reduce((sum, { total }) => sum + total, 0)),
            },
          ],
          items: parents.map(
            ({ email, students, total }) =>
              `${email}: ${students.join(", ")}, ${money(total)}`
          ),
          ...(notes.length > 0 && { warning: notes.join(" ") }),
        },
      };
    },
    run: fees.sendFeeReminders,
  };
}

/** Pays the saved salaries, so the AI never decides an amount except a bonus. */
function paySalariesTool(): ChangeTool {
  const employee = processSalariesSchema.shape.entries.element
    .pick({ employee_type: true, employee_id: true })
    .extend({ bonus: z.number().min(0).optional() });

  return {
    kind: "change",
    name: "pay_salaries",
    group: "money",
    description:
      "Records the salary payments of a month at each person's saved salary. Use `everyone` for all employees; `employees` sets who to pay, or the bonuses when `everyone` is true. People already paid that month are left out.",
    roles: ["admin"],
    service: salaries.processMonthlySalaries,
    input: processSalariesSchema
      .pick({ month: true, year: true })
      .extend({
        everyone: z.boolean().optional(),
        employees: z.array(employee).optional(),
      }),
    async prepare(_actor, input) {
      const { month, year, everyone, employees = [] } = input as {
        month: number;
        year: number;
        everyone?: boolean;
        employees?: z.output<typeof employee>[];
      };
      const [bases, payments] = await Promise.all([
        listSalaryBases(),
        listSalaryPayments({ month: Number(month), year: Number(year) }),
      ]);
      const people = new Map(
        [
          ...bases.teachers.map((row) => ({
            type: "teacher",
            row: row as Row,
            name: textAt(row, "profiles.full_name"),
          })),
          ...bases.staff.map((row) => ({
            type: "support_staff",
            row: row as Row,
            name: row.full_name,
          })),
          ...bases.principal.map((row) => ({
            type: "principal",
            row: row as Row,
            name: row.full_name,
          })),
        ].map((person) => [`${person.type}:${person.row.id}`, person])
      );
      const bonuses = new Map(
        employees.map((item) => [
          `${item.employee_type}:${item.employee_id}`,
          item.bonus ?? 0,
        ])
      );
      const unknown = [...bonuses.keys()].find((key) => !people.has(key));
      if (unknown) return { error: `There is no employee ${unknown}.` };

      const paid = new Set(
        payments.map((row) => `${row.employee_type}:${row.employee_id}`)
      );
      const chosen = everyone ? [...people.keys()] : [...bonuses.keys()];
      const entries = chosen
        .filter((key) => !paid.has(key))
        .map((key) => {
          const { type, row, name } = people.get(key)!;
          return {
            name,
            employee_type: type,
            employee_id: String(row.id),
            base_salary: Number(row.salary),
            bonus: bonuses.get(key) ?? 0,
          };
        });
      if (entries.length === 0) {
        return { error: "Nobody is left to pay for that month." };
      }

      const total = entries.reduce(
        (sum, entry) => sum + entry.base_salary + entry.bonus,
        0
      );
      const skipped = chosen.length - entries.length;
      return {
        input: {
          month,
          year,
          entries: entries.map((entry) => without(entry, "name")),
        },
        preview: {
          title: "Pay salaries",
          details: [
            { label: "Month", value: `${month}/${year}` },
            { label: "Employees", value: String(entries.length) },
            { label: "Total", value: money(total) },
          ],
          items: entries.map(
            ({ name, base_salary, bonus }) =>
              `${name}: ${money(base_salary)}${bonus ? ` + ${money(bonus)} bonus` : ""}`
          ),
          ...(skipped && {
            warning: `${skipped} already paid for this month and left out.`,
          }),
        },
      };
    },
    run: (actor, input) => salaries.processMonthlySalaries(actor, input),
  };
}

function nothingToChange(input: Input) {
  return Object.keys(input).length === 0
    ? { error: "Say which fields to change." }
    : null;
}

function savePrincipalTool(): ChangeTool {
  const saved = async () => {
    const { data, error } = await createSupabaseAdmin()
      .from("principal")
      .select("*")
      .order("created_at")
      .limit(1)
      .maybeSingle();
    if (error) throw error;
    return columns("full_name", "phone", "email", "qualification", "salary")(
      data ?? {}
    );
  };
  return {
    kind: "change",
    name: "save_principal",
    group: "people",
    description: "Adds the principal or changes some of their details.",
    roles: ["admin"],
    service: staff.savePrincipal,
    input: principalSchema.partial(),
    async prepare(_actor, input) {
      return (
        nothingToChange(input) ?? {
          input,
          preview: {
            title: "Save the principal",
            ...(await describeInput(input, await saved())),
          },
        }
      );
    },
    run: async (actor, input) =>
      staff.savePrincipal(actor, { ...(await saved()), ...input }),
  };
}

function updateProfileTool(): ChangeTool {
  const saved = async (actor: Actor) => {
    const { data, error } = await createSupabaseAdmin()
      .from("profiles")
      .select("full_name, phone")
      .eq("id", actor.userId)
      .single();
    if (error) throw error;
    return columns("full_name", "phone")(data);
  };
  return {
    kind: "change",
    name: "update_my_profile",
    group: "website",
    description: "Changes the name or phone number of the person asking.",
    roles: ["admin", "teacher"],
    service: profile.updateOwnProfile,
    input: profileUpdateSchema.omit({ password: true }).partial(),
    async prepare(actor, input) {
      return (
        nothingToChange(input) ?? {
          input,
          preview: {
            title: "Change your profile",
            ...(await describeInput(input, await saved(actor))),
          },
        }
      );
    },
    run: async (actor, input) =>
      profile.updateOwnProfile(actor, { ...(await saved(actor)), ...input }),
  };
}

const QUESTION_NAMES = { mcq: "Multiple choice", short: "Short", long: "Long" };

/** The AI writes the paper after Confirm, so nothing is spent on a mistake. */
function createPaperTool(): ChangeTool {
  const tool = change({
    name: "create_paper",
    group: "teaching",
    title: "Write a question paper",
    description:
      "Writes a new question paper with answers, for a section and subject the teacher teaches. `source` is topic, weak_students (practice for students who find the topic hard) or document (only from one of the teacher's own documents, with its document_id from list_my_documents). Give a topic, empty only for a whole document. `mix` is the number of questions of each type and the marks for each one; use count 0 and marks 1 for a type that is not wanted.",
    service: papers.generatePaper,
    roles: ["teacher"],
    input: generatePaperSchema,
    warning:
      "The paper is written after you press Confirm. This can take a few minutes. Please keep this page open.",
  });
  return {
    ...tool,
    async prepare(actor, input) {
      if ((input.source === "document") !== Boolean(input.document_id)) {
        return { error: "Give a document_id together with the source document, and only then." };
      }
      const { mix, ...rest } = input as { mix: Mix };
      const prepared = await tool.prepare(actor, without(rest, "source"));
      if ("error" in prepared) return prepared;
      const { details } = prepared.preview;
      return {
        input,
        preview: {
          ...prepared.preview,
          details: [
            ...details,
            ...(input.source === "weak_students"
              ? [{ label: "For", value: "Students who find this hard" }]
              : []),
            ...QUESTION_TYPES.filter((type) => mix[type].count > 0).map((type) => ({
              label: QUESTION_NAMES[type],
              value: `${mix[type].count} × ${mix[type].marks} marks`,
            })),
            { label: "Total marks", value: String(marksOfMix(mix)) },
          ],
        },
      };
    },
    async run(actor, input) {
      const result = await tool.run(actor, input);
      return result.ok
        ? {
            ...result,
            message: "The paper is ready under Papers. Please check its questions and answers before you use it.",
          }
        : result;
    },
  };
}

function updateTestTool(): ChangeTool {
  const fields = updateTestSchema.extend({ test_date: date.optional() });
  // The record loader does not know the teacher, so the owner is checked here.
  const own = async (actor: Actor, testId: unknown) => {
    const row = await loadRecord("test", String(testId));
    const teacher = row && (await loadRecord("teacher", String(row.teacher_id)));
    return teacher?.profile_id === actor.userId ? row : null;
  };
  const saved = columns("title", "total_marks", "test_date", "topic");
  return {
    kind: "change",
    name: "update_test",
    group: "teaching",
    description: "Changes one of the teacher's own tests.",
    roles: ["teacher"],
    service: tests.updateTest,
    input: fields.partial().extend({ test_id: id }),
    async prepare(actor, input) {
      const row = await own(actor, input.test_id);
      if (!row) return { error: "Test not found." };
      const changes = without(input, "test_id");
      return (
        nothingToChange(changes) ?? {
          input,
          preview: {
            title: `Change a test: ${labelOf("test", row)}`,
            ...(await describeInput(changes, saved(row))),
          },
        }
      );
    },
    async run(actor, input) {
      const row = await own(actor, input.test_id);
      if (!row) return fail("Test not found.");
      return tests.updateTest(actor, { ...saved(row), ...input } as never);
    },
  };
}

/** Pictures are uploaded by hand, so this covers texts, colours and switches. */
function updateWebsiteTool(): ChangeTool {
  const short = z.string().max(300).optional();
  const colour = z.string().optional().describe("Such as #1a56db");
  const link = z.string().optional().describe("Starts with https://");
  const merged = (input: Input, current: ReturnType<typeof siteContentFromRow>) => {
    const { sections: blocks = [], show = {}, ...fields } = input as {
      sections?: { id?: string; title: string; text: string }[];
      show?: Record<string, boolean>;
    };
    const next: Row = { ...current };
    for (const [key, value] of Object.entries(fields)) {
      const old = next[key];
      next[key] =
        value && typeof value === "object" ? { ...(old as Row), ...value } : value;
    }
    const ids = new Set(current.sections.map(({ id }) => id));
    next.sections = [
      ...current.sections.map((section) => {
        const block = blocks.find(({ id }) => id === section.id);
        return {
          ...section,
          ...(block && { title: block.title, text: block.text }),
          visible: show[section.id] ?? section.visible,
        };
      }),
      ...blocks
        .filter(({ id }) => !id || !ids.has(id))
        .map(({ title, text }, index) => ({
          ...NO_WORDS,
          title,
          text,
          id: `section-${Date.now()}-${index}`,
          kind: "text",
          visible: true,
          layout: "text",
          imageUrl: "",
          cards: [],
          ur: NO_WORDS,
        })),
    ];
    return next;
  };
  return {
    kind: "change",
    name: "update_website",
    group: "website",
    description:
      "Changes texts, colours, links and switches of the public website. It goes live as soon as it is confirmed. `sections` changes the title and text of the sections you name by `id`, and adds those without an `id`; all others stay. `show` shows or hides sections by `id`. Cards, pictures, the order and the Urdu words are changed in the website editor.",
    roles: ["admin"],
    service: website.saveWebsite,
    input: z.object({
      name: short,
      tagline: short,
      heroText: z.string().max(500).optional(),
      aboutText: z.string().max(5000).optional(),
      contactEmail: short,
      contactPhone: short,
      address: z.string().max(500).optional(),
      colors: z
        .strictObject({ primary: colour, secondary: colour, accent: colour })
        .optional(),
      socialLinks: z
        .strictObject({ facebook: link, instagram: link, youtube: link, x: link, whatsapp: link })
        .optional(),
      show: z.record(z.string(), z.boolean()).optional(),
      sections: z
        .array(
          z.strictObject({
            id: z.string().optional(),
            title: z.string().min(1).max(120),
            text: z.string().max(3000),
          })
        )
        .max(10)
        .optional(),
    }),
    async prepare(_actor, input) {
      const current = siteContentFromRow(await getSiteSettings());
      const before: Row = Object.fromEntries(
        Object.entries(input).map(([key, value]) => {
          const old = current[key as keyof typeof current];
          if (key === "sections") {
            const named = (value as { id?: string }[]).map(({ id }) => id);
            return [
              key,
              current.sections
                .filter(({ id }) => named.includes(id))
                .map(({ title, text }) => ({ title, text })),
            ];
          }
          if (key === "show") {
            return [
              key,
              Object.fromEntries(
                current.sections
                  .filter(({ id }) => id in (value as Row))
                  .map(({ id, visible }) => [id, visible])
              ),
            ];
          }
          return value && typeof value === "object"
            ? [key, Object.fromEntries(Object.keys(value).map((name) => [name, (old as Row)[name]]))]
            : [key, old];
        })
      );
      return (
        nothingToChange(input) ?? {
          input,
          preview: {
            title: "Change the public website",
            ...(await describeInput(input, before)),
            warning: "Visitors see the change straight away.",
          },
        }
      );
    },
    run: async (actor, input) =>
      website.saveWebsite(
        actor,
        merged(input, siteContentFromRow(await getSiteSettings()))
      ),
  };
}
