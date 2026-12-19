"use server";

import { adminActor } from "@/lib/dal/auth";
import * as review from "@/lib/services/admission-review";
import { refreshPages } from "@/lib/utils/form-action";

export async function reviewApplications(input: { rules: string; class_id: string }) {
  const result = await review.reviewApplications(await adminActor(), input);
  return result.ok ? result.data : { error: result.error };
}

export async function applyDecisions(
  decisions: (
    | { decision: "approve"; id: string; section_id: string; roll_number: string }
    | { decision: "reject"; id: string; rejection_reason: string }
  )[]
) {
  const result = await review.applyDecisions(await adminActor(), decisions);
  refreshPages(result);
  return result.ok ? result.data : { error: result.error };
}
