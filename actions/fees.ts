"use server";

import { adminActor } from "@/lib/dal/auth";
import * as fees from "@/lib/services/fees";
import type { ActionState } from "@/lib/utils/action-state";
import { finishForm } from "@/lib/utils/form-action";

function readStructureForm(formData: FormData) {
  return {
    class_id: formData.get("class_id"),
    fee_type: "tuition",
    amount: formData.get("amount"),
    academic_year: formData.get("academic_year"),
  };
}

export async function createFeeStructure(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  return finishForm(
    await fees.createFeeStructure(
      await adminActor(),
      readStructureForm(formData)
    )
  );
}

export async function updateFeeStructure(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  return finishForm(
    await fees.updateFeeStructure(await adminActor(), {
      id: formData.get("id"),
      ...readStructureForm(formData),
    })
  );
}

export async function deleteFeeStructure(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  return finishForm(
    await fees.deleteFeeStructure(await adminActor(), {
      id: formData.get("id"),
    })
  );
}

export async function generateStudentFees(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  return finishForm(
    await fees.generateStudentFees(await adminActor(), {
      academic_year: formData.get("academic_year"),
      month: formData.get("month"),
      year: formData.get("year"),
      due_date: formData.get("due_date"),
      class_id: formData.get("class_id") || undefined,
    })
  );
}

export async function recordFeePayment(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  return finishForm(
    await fees.recordFeePayment(await adminActor(), {
      student_fee_id: formData.get("student_fee_id"),
      amount_paid: formData.get("amount_paid"),
      payment_date: formData.get("payment_date"),
      remarks: formData.get("remarks") || "",
    })
  );
}

export async function sendFeeReminders(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  return finishForm(
    await fees.sendFeeReminders(await adminActor(), {
      student_fee_ids: formData.getAll("student_fee_id"),
    })
  );
}
