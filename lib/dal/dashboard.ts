import "server-only";

import { formatMoney } from "@/lib/reports/period";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { plainError } from "@/lib/utils/plain-messages";

type Counted = "teachers" | "students" | "classes" | "subjects" | "vehicles";

/** The numbers on the dashboard. One that cannot be read is null, never 0. */
export async function getDashboardCounts() {
  const db = createSupabaseAdmin();
  const all = (table: Counted) =>
    db.from(table).select("*", { count: "exact", head: true });
  const read = async (
    query: PromiseLike<{ count: number | null; error: { message: string } | null }>
  ) => {
    const { count, error } = await query;
    if (error) plainError(error); // Goes to the server log.
    return error ? null : count;
  };

  const [pending, students, teachers, admins, classes, subjects, vehicles] =
    await Promise.all([
      read(
        db
          .from("admissions")
          .select("*", { count: "exact", head: true })
          .eq("status", "pending")
      ),
      read(all("students")),
      read(all("teachers")),
      read(
        db
          .from("profiles")
          .select("*", { count: "exact", head: true })
          .eq("role", "admin")
      ),
      read(all("classes")),
      read(all("subjects")),
      read(all("vehicles")),
    ]);
  return { pending, students, teachers, admins, classes, subjects, vehicles };
}

export type Activity = { id: string; text: string; at: string; href: string };

/** The newest things that happened in the school, newest first. */
export async function listRecentActivity(limit = 8): Promise<Activity[]> {
  const db = createSupabaseAdmin();
  const [admissions, students, teachers, payments] = await Promise.all([
    db
      .from("admissions")
      .select("id, student_name, submitted_at")
      .order("submitted_at", { ascending: false })
      .limit(limit),
    db
      .from("students")
      .select("id, full_name, created_at")
      .order("created_at", { ascending: false })
      .limit(limit),
    db
      .from("teachers")
      .select("id, created_at, profiles(full_name)")
      .order("created_at", { ascending: false })
      .limit(limit),
    db
      .from("fee_payments")
      .select("id, amount_paid, created_at, student_fees(students(full_name))")
      .not("created_at", "is", null)
      .order("created_at", { ascending: false })
      .limit(limit),
  ]);
  const error =
    admissions.error ?? students.error ?? teachers.error ?? payments.error;
  if (error) throw error;

  return [
    ...(admissions.data ?? []).map((row) => ({
      id: row.id,
      text: `${row.student_name} applied for admission`,
      at: row.submitted_at,
      href: `/admin/admissions/${row.id}`,
    })),
    ...(students.data ?? []).map((row) => ({
      id: row.id,
      text: `${row.full_name} was added as a student`,
      at: row.created_at,
      href: `/admin/students/${row.id}`,
    })),
    ...(teachers.data ?? []).map((row) => ({
      id: row.id,
      text: `${row.profiles?.full_name ?? "Someone"} was added as a teacher`,
      at: row.created_at,
      href: `/admin/teachers/${row.id}`,
    })),
    ...(payments.data ?? []).map((row) => ({
      id: row.id,
      text: `${row.student_fees?.students?.full_name ?? "A student"} paid ${formatMoney(Number(row.amount_paid))} in fees`,
      at: row.created_at ?? "",
      href: "/admin/fees/collection",
    })),
  ]
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
    .slice(0, limit);
}
