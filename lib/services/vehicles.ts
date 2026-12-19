import "server-only";

import type { z } from "zod";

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
import { vehicleSchema, vehicleUpdateSchema } from "@/validations/vehicle";
import { plainError } from "@/lib/utils/plain-messages";

function toVehicleRow(data: z.output<typeof vehicleSchema>) {
  return {
    name: data.name,
    registration_number: data.registration_number || null,
    capacity: data.capacity ?? null,
    monthly_fee: data.monthly_fee,
    is_active: data.is_active,
  };
}

function saveError(error: { message: string; code?: string }) {
  return fail(
    isDuplicate(error)
      ? "A vehicle with that registration already exists."
      : plainError(error)
  );
}

export async function createVehicle(actor: Actor, input: unknown) {
  requireRole(actor, "admin");
  const parsed = vehicleSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "Invalid vehicle.");

  const { error } = await createSupabaseAdmin()
    .from("vehicles")
    .insert(toVehicleRow(parsed.data));
  if (error) return saveError(error);

  return done("Vehicle created.", ["/admin/vehicles", "/admin"]);
}

export async function updateVehicle(actor: Actor, input: unknown) {
  requireRole(actor, "admin");
  const parsed = vehicleUpdateSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "Invalid vehicle.");

  const { error } = await createSupabaseAdmin()
    .from("vehicles")
    .update({
      ...toVehicleRow(parsed.data),
      updated_at: new Date().toISOString(),
    })
    .eq("id", parsed.data.id);
  if (error) return saveError(error);

  return done("Vehicle updated.", [
    "/admin/vehicles",
    `/admin/vehicles/${parsed.data.id}`,
    "/admin",
  ]);
}

export async function deleteVehicle(actor: Actor, input: { id: unknown }) {
  requireRole(actor, "admin");
  const id = rowId(input);
  if (!id) return fail("Vehicle not found.");

  const pages = ["/admin/vehicles", "/admin"];
  const { error } = await createSupabaseAdmin()
    .from("vehicles")
    .delete()
    .eq("id", id);
  if (error) return fail(plainError(error), pages);

  return done("Vehicle deleted.", pages);
}
