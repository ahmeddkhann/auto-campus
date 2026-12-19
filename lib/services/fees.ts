import "server-only";

import {
  done,
  fail,
  invalid,
  isDuplicate,
  requireRole,
  rowId,
  type Actor,
} from "@/lib/services/core";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { allRows } from "@/lib/supabase/all-rows";
import { sendFeeReminderEmail, wasNotSent } from "@/lib/auth/mail";
import { planReminders, REMIND_AGAIN_DAYS, type Reminder } from "@/lib/fees/reminders";
import { getSchool } from "@/lib/reports/school";
import {
  feePaymentSchema,
  feeRemindersSchema,
  feeStructureSchema,
  feeStructureUpdateSchema,
  generateFeesSchema,
} from "@/validations/fee";
import { plainError } from "@/lib/utils/plain-messages";

const STRUCTURE_PAGES = ["/admin/fees/structures"];
const FEE_PAGES = ["/admin/fees/collection", "/admin/fees/reports"];
const REMINDER_PAGES = ["/admin/fees/reminders"];

export async function createFeeStructure(actor: Actor, input: unknown) {
  requireRole(actor, "admin");
  const parsed = feeStructureSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "Please check the fee details.");

  const { error } = await createSupabaseAdmin()
    .from("fee_structures")
    .insert(parsed.data);
  if (error) {
    return fail(
      isDuplicate(error)
        ? "This class already has a fee for that year."
        : plainError(error)
    );
  }

  return done("Fee added.", STRUCTURE_PAGES);
}

export async function updateFeeStructure(actor: Actor, input: unknown) {
  requireRole(actor, "admin");
  const parsed = feeStructureUpdateSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "Please check the fee details.");

  const { error } = await createSupabaseAdmin()
    .from("fee_structures")
    .update({
      class_id: parsed.data.class_id,
      fee_type: "tuition",
      amount: parsed.data.amount,
      academic_year: parsed.data.academic_year,
      updated_at: new Date().toISOString(),
    })
    .eq("id", parsed.data.id);
  if (error) return fail(plainError(error));

  return done("Fee saved.", STRUCTURE_PAGES);
}

export async function deleteFeeStructure(actor: Actor, input: { id: unknown }) {
  requireRole(actor, "admin");
  const id = rowId(input);
  if (!id) return fail("This fee could not be found. Please refresh the page.");

  const { error } = await createSupabaseAdmin()
    .from("fee_structures")
    .delete()
    .eq("id", id);
  if (error) return fail(plainError(error), STRUCTURE_PAGES);

  return done("Fee structure deleted.", STRUCTURE_PAGES);
}

/**
 * Creates tuition and transport fees for a month, for one class or all of them.
 * Existing ones are skipped.
 */
export async function generateStudentFees(actor: Actor, input: unknown) {
  requireRole(actor, "admin");
  const parsed = generateFeesSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "Invalid generate input.");

  const { academic_year, month, year, due_date, class_id } = parsed.data;
  const admin = createSupabaseAdmin();
  let structureQuery = admin
    .from("fee_structures")
    .select("*")
    .eq("academic_year", academic_year)
    .eq("fee_type", "tuition");
  if (class_id) structureQuery = structureQuery.eq("class_id", class_id);
  const { data: structures, error: structureError } = await structureQuery;
  if (structureError) return fail(plainError(structureError));
  if (!structures?.length) {
    return fail(
      class_id
        ? "This class has no tuition fee for that school year."
        : "No tuition fees are set for that school year. Please set them under Tuition fees first."
    );
  }

  const loaded = await Promise.all([
    allRows((from, to) =>
      admin
        .from("students")
        .select(
          "id, vehicle_id, section_id, sections(class_id), vehicles(id, monthly_fee, is_active)"
        )
        .eq("status", "active")
        .order("id")
        .range(from, to)
    ),
    allRows((from, to) =>
      admin
        .from("student_scholarships")
        .select("student_id, scholarship_percent")
        .eq("academic_year", academic_year)
        .eq("is_active", true)
        .order("id")
        .range(from, to)
    ),
  ]).catch((error: Error) => error);
  if (loaded instanceof Error) return fail(plainError(loaded));
  const [students, scholarships] = loaded;

  const scholarshipByStudent = new Map(
    scholarships.map((s) => [
      s.student_id,
      Number(s.scholarship_percent),
    ])
  );

  const period = { month, year, status: "pending" as const, due_date };
  let created = 0;
  let skipped = 0;

  for (const student of students) {
    const section = Array.isArray(student.sections)
      ? student.sections[0]
      : student.sections;
    const classId = section?.class_id;
    if (!classId || (class_id && classId !== class_id)) continue;

    const fees = structures
      .filter((structure) => structure.class_id === classId)
      .map((structure) => {
        const gross = Number(structure.amount);
        const percent = scholarshipByStudent.get(student.id) ?? 0;
        const discount = (gross * percent) / 100;
        return {
          student_id: student.id,
          fee_structure_id: structure.id as string | null,
          vehicle_id: null as string | null,
          gross_amount: gross,
          scholarship_discount: discount,
          fine_amount: 0,
          net_amount: Math.max(gross - discount, 0),
          ...period,
        };
      });

    const vehicle = Array.isArray(student.vehicles)
      ? student.vehicles[0]
      : student.vehicles;
    if (student.vehicle_id && vehicle?.is_active) {
      const gross = Number(vehicle.monthly_fee);
      fees.push({
        student_id: student.id,
        fee_structure_id: null,
        vehicle_id: student.vehicle_id,
        gross_amount: gross,
        scholarship_discount: 0,
        fine_amount: 0,
        net_amount: Math.max(gross, 0),
        ...period,
      });
    }

    for (const fee of fees) {
      const { error } = await admin.from("student_fees").insert(fee);
      if (!error) created += 1;
      else if (isDuplicate(error)) skipped += 1;
      else return fail(plainError(error));
    }
  }

  return done(
    `Generated ${created} fee record(s). Skipped ${skipped} duplicate(s).`,
    FEE_PAGES,
    { created, skipped }
  );
}

export async function recordFeePayment(actor: Actor, input: unknown) {
  requireRole(actor, "admin");
  const parsed = feePaymentSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "Invalid payment.");

  const admin = createSupabaseAdmin();
  const { data: fee, error: feeError } = await admin
    .from("student_fees")
    .select("id, net_amount, fee_payments(amount_paid)")
    .eq("id", parsed.data.student_fee_id)
    .maybeSingle();
  if (feeError || !fee) return fail("Fee record not found.");

  const { error: payError } = await admin.from("fee_payments").insert({
    student_fee_id: parsed.data.student_fee_id,
    amount_paid: parsed.data.amount_paid,
    payment_date: parsed.data.payment_date,
    received_by: actor.userId,
    remarks: parsed.data.remarks || null,
  });
  if (payError) return fail(plainError(payError));

  const previousPaid = (fee.fee_payments ?? []).reduce(
    (sum: number, p: { amount_paid: number }) => sum + Number(p.amount_paid),
    0
  );
  const totalPaid = previousPaid + parsed.data.amount_paid;
  const net = Number(fee.net_amount);
  let status: "pending" | "partial" | "paid" = "pending";
  if (totalPaid <= 0) status = "pending";
  else if (totalPaid + 0.0001 >= net) status = "paid";
  else status = "partial";

  await admin
    .from("student_fees")
    .update({ status, updated_at: new Date().toISOString() })
    .eq("id", fee.id);

  return done("Payment recorded.", FEE_PAGES);
}

/** Emails sent at the same moment. More would upset many mail servers. */
const EMAILS_AT_ONCE = 5;

/**
 * Emails parents about the given overdue fees, one email per parent. Each fee is
 * marked as reminded before its email goes out, so a second click, a retry or a
 * run by another admin never emails the same parent twice.
 */
export async function sendFeeReminders(actor: Actor, input: unknown) {
  requireRole(actor, "admin");
  const parsed = feeRemindersSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "Invalid reminders.");

  // Planned again, so a fee that was paid in the meantime is left out.
  const plan = await planReminders({ feeIds: parsed.data.student_fee_ids });
  if ("error" in plan) return fail(plan.error);
  if (plan.parents.length === 0) {
    return fail("Nobody is left to remind. These fees were paid or already reminded.");
  }

  const { name: schoolName } = await getSchool();
  const outcomes: ("sent" | "taken" | "failed" | "unsure")[] = [];
  for (let start = 0; start < plan.parents.length; start += EMAILS_AT_ONCE) {
    outcomes.push(
      ...(await Promise.all(
        plan.parents
          .slice(start, start + EMAILS_AT_ONCE)
          .map((parent) => remind(parent, schoolName))
      ))
    );
  }

  const namesOf = (outcome: string) =>
    plan.parents
      .filter((_, index) => outcomes[index] === outcome)
      .flatMap((parent) => parent.students)
      .join(", ");
  const count = outcomes.filter((outcome) => outcome === "sent").length;
  const failed = namesOf("failed");
  const unsure = namesOf("unsure");
  const message = [
    `Sent ${count} reminder email(s).`,
    failed && `Not sent, please try again: the parent of ${failed}.`,
    unsure &&
      `The mail server gave no clear answer, so these may or may not have arrived: the parent of ${unsure}.`,
    plan.waiting > 0 && `${plan.waiting} parent(s) are left for the next run.`,
  ]
    .filter(Boolean)
    .join(" ");
  return count > 0 || unsure
    ? done(message, REMINDER_PAGES)
    : fail(message, REMINDER_PAGES);
}

async function remind(parent: Reminder, schoolName: string) {
  const fees = createSupabaseAdmin().from("student_fees");
  const ids = parent.fees.map((fee) => fee.id);
  const before = new Date(Date.now() - REMIND_AGAIN_DAYS * 86_400_000);
  const { data: claimed, error } = await fees
    .update({ reminded_at: new Date().toISOString() })
    .in("id", ids)
    .or(`reminded_at.is.null,reminded_at.lt.${before.toISOString()}`)
    .select("id");
  if (error) {
    console.error("Marking a fee reminder failed:", error.message);
    return "failed";
  }
  const own = new Set(claimed.map((fee) => fee.id));
  if (own.size === 0) return "taken";

  try {
    await sendFeeReminderEmail({
      to: parent.email,
      schoolName,
      fees: parent.fees.filter((fee) => own.has(fee.id)),
    });
    return "sent";
  } catch (cause) {
    console.error("Sending a fee reminder failed:", cause);
    if (!wasNotSent(cause)) return "unsure";
    const { error: undoError } = await fees
      .update({ reminded_at: null })
      .in("id", [...own]);
    if (undoError) console.error("Undoing a reminder failed:", undoError.message);
    return undoError ? "unsure" : "failed";
  }
}
