import "server-only";

import { amountPaid, textAt, type Row } from "@/lib/ai/tools/records";
import { monthName } from "@/lib/reports/period";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { allRows } from "@/lib/supabase/all-rows";

/** A parent hears about the same fee at most once in this many days. */
export const REMIND_AGAIN_DAYS = 7;
/** Parents emailed in one run. The rest wait for the next one. */
export const PARENTS_PER_RUN = 50;

export type ReminderFee = {
  id: string;
  student: string;
  /** For example "Tuition, December 2026". */
  name: string;
  due: string;
  left: number;
};

/** One email: everything one parent owes, for all their children. */
export type Reminder = {
  email: string;
  students: string[];
  fees: ReminderFee[];
  total: number;
};

type Plan = {
  parents: Reminder[];
  /** Parents over the limit of one run. */
  waiting: number;
  /** Students whose parent cannot be emailed. */
  noEmail: string[];
  /** Students whose parent was emailed in the last days. */
  reminded: string[];
};

/** Works out who would get a reminder, without sending anything. */
export async function planReminders({
  classId,
  studentId,
  feeIds,
}: {
  classId?: string;
  studentId?: string;
  feeIds?: string[];
} = {}): Promise<Plan | { error: string }> {
  const today = new Date().toISOString().slice(0, 10);
  let rows: Row[];
  try {
    rows = await allRows((from, to) => {
      let query = createSupabaseAdmin()
        .from("student_fees")
        .select(
          `id, student_id, month, year, due_date, net_amount, vehicle_id, reminded_at,
          fee_payments(amount_paid),
          students(full_name, roll_number, guardian_email, guardian_email_confirmed_at,
            sections(name, class_id, classes(name)))`
        )
        .neq("status", "paid")
        .lt("due_date", today);
      if (studentId) query = query.eq("student_id", studentId);
      return query.order("due_date").order("id").range(from, to);
    });
  } catch (error) {
    // 42703: the column does not exist yet.
    if ((error as { code?: string }).code === "42703") {
      return {
        error:
          "Fee reminders are not set up yet. Please ask the person who manages this website to run supabase_migration/migrations.sql.",
      };
    }
    throw error;
  }

  const wanted = feeIds && new Set(feeIds);
  const recent = Date.now() - REMIND_AGAIN_DAYS * 86_400_000;
  const parents = new Map<string, Reminder>();
  const noEmail = new Set<string>();
  const reminded = new Set<string>();

  for (const row of rows) {
    const left = Number(row.net_amount) - amountPaid(row);
    if (left <= 0 || (wanted && !wanted.has(String(row.id)))) continue;
    if (classId && textAt(row, "students.sections.class_id") !== classId) continue;

    const name = textAt(row, "students.full_name");
    const student = `${name} (roll ${textAt(row, "students.roll_number")}, ${textAt(row, "students.sections.classes.name")} ${textAt(row, "students.sections.name")})`;
    const email = textAt(row, "students.guardian_email").toLowerCase();
    if (!email || !textAt(row, "students.guardian_email_confirmed_at")) {
      noEmail.add(student);
      continue;
    }
    if (row.reminded_at && new Date(String(row.reminded_at)).getTime() >= recent) {
      reminded.add(student);
      continue;
    }

    const parent = parents.get(email) ?? { email, students: [], fees: [], total: 0 };
    if (!parent.students.includes(student)) parent.students.push(student);
    const month = `${row.year}-${String(row.month).padStart(2, "0")}`;
    parent.fees.push({
      id: String(row.id),
      student: name,
      name: `${row.vehicle_id ? "Transport" : "Tuition"}, ${monthName(month)}`,
      due: String(row.due_date),
      left,
    });
    parent.total += left;
    parents.set(email, parent);
  }

  const all = [...parents.values()];
  return {
    parents: all.slice(0, PARENTS_PER_RUN),
    waiting: Math.max(all.length - PARENTS_PER_RUN, 0),
    noEmail: [...noEmail],
    reminded: [...reminded],
  };
}
