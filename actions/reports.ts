"use server";

import { adminActor } from "@/lib/dal/auth";
import type { Period } from "@/lib/reports/period";
import * as reports from "@/lib/services/reports";

export async function summariseFinances(period: Period) {
  const result = await reports.summariseFinances(await adminActor(), period);
  return result.ok ? result.data : { error: result.error };
}

export async function createList(_prev: unknown, formData: FormData) {
  const result = await reports.createList(await adminActor(), {
    request: formData.get("request"),
    from: formData.get("from"),
    to: formData.get("to"),
  });
  return result.ok ? { report: result.data } : { error: result.error };
}
