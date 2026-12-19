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
import {
  feePaymentSchema,
  feeStructureSchema,
  feeStructureUpdateSchema,
  generateFeesSchema,
} from "@/validations/fee";

const STRUCTURE_PAGES = ["/admin/fees/structures"];
const FEE_PAGES = ["/admin/fees/collection", "/admin/fees/reports"];

export async function createFeeStructure(actor: Actor, input: unknown) {
  requireRole(actor, "admin");
  const parsed = feeStructureSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "Invalid structure.");

  const { error } = await createSupabaseAdmin()
    .from("fee_structures")
    .insert(parsed.data);
  if (error) {
    return fail(
      isDuplicate(error)
        ? "A structure for that class/type/year already exists."
        : error.message
    );
  }

  return done("Fee structure created.", STRUCTURE_PAGES);
}

export async function updateFeeStructure(actor: Actor, input: unknown) {
  requireRole(actor, "admin");
  const parsed = feeStructureUpdateSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "Invalid structure.");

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
  if (error) return fail(error.message);

  return done("Fee structure updated.", STRUCTURE_PAGES);
}

export async function deleteFeeStructure(actor: Actor, input: { id: unknown }) {
  requireRole(actor, "admin");
  const id = rowId(input);
  if (!id) return fail("Fee structure not found.");

  const { error } = await createSupabaseAdmin()
    .from("fee_structures")
    .delete()
    .eq("id", id);
  if (error) return fail(error.message, STRUCTURE_PAGES);

  return done("Fee structure deleted.", STRUCTURE_PAGES);
}

/** Creates tuition and transport fees for a month. Existing ones are skipped. */
export async function generateStudentFees(actor: Actor, input: unknown) {
  requireRole(actor, "admin");
  const parsed = generateFeesSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "Invalid generate input.");

  const { academic_year, month, year, due_date } = parsed.data;
  const admin = createSupabaseAdmin();
  const { data: structures, error: structureError } = await admin
    .from("fee_structures")
    .select("*")
    .eq("academic_year", academic_year)
    .eq("fee_type", "tuition");
  if (structureError) return fail(structureError.message);
  if (!structures?.length) {
    return fail("No tuition fee structures found for that academic year.");
  }

  const { data: students, error: studentError } = await admin
    .from("students")
    .select(
      "id, vehicle_id, section_id, sections(class_id), vehicles(id, monthly_fee, is_active)"
    )
    .eq("status", "active");
  if (studentError) return fail(studentError.message);

  const { data: scholarships } = await admin
    .from("student_scholarships")
    .select("student_id, scholarship_percent")
    .eq("academic_year", academic_year)
    .eq("is_active", true);

  const scholarshipByStudent = new Map(
    (scholarships ?? []).map((s) => [
      s.student_id,
      Number(s.scholarship_percent),
    ])
  );

  const period = { month, year, status: "pending" as const, due_date };
  let created = 0;
  let skipped = 0;

  for (const student of students ?? []) {
    const section = Array.isArray(student.sections)
      ? student.sections[0]
      : student.sections;
    const classId = section?.class_id;
    if (!classId) continue;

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
      else return fail(error.message);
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
  if (payError) return fail(payError.message);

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
