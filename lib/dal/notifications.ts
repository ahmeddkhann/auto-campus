import "server-only";

import { listActiveHeadSections } from "@/lib/dal/teacher-panel";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { isWeekend, schoolDay } from "@/lib/utils/school-day";

/**
 * Things that wait for somebody. Nothing is stored: each one is worked out from
 * the records, so it goes away by itself when the work is done.
 */
export type Notification = { id: string; text: string; href: string };

const some = (count: number, one: string, many: string) =>
  count === 1 ? `1 ${one}` : `${count} ${many}`;

/** One that cannot be read is left out, so that the others still show. */
async function collect(parts: Promise<Notification[]>[]) {
  const results = await Promise.allSettled(parts);
  const failed = results.filter((result) => result.status === "rejected");
  for (const { reason } of failed) {
    console.error("A notification could not be read:", reason?.message ?? reason);
  }
  if (failed.length === results.length) throw new Error("No notification could be read.");
  return results.flatMap((result) =>
    result.status === "fulfilled" ? result.value : []
  );
}

type Counted = PromiseLike<{ count: number | null; error: Error | null }>;

async function waiting(
  query: Counted,
  id: string,
  href: string,
  text: (count: number) => string
) {
  const { count, error } = await query;
  if (error) throw error;
  return count ? [{ id, href, text: text(count) }] : [];
}

export function listAdminNotifications() {
  const db = createSupabaseAdmin();
  const only = { count: "exact", head: true } as const;
  return collect([
    waiting(
      db.from("admissions").select("*", only).eq("status", "pending"),
      "admissions",
      "/admin/admissions?status=pending",
      (n) => `${some(n, "admission is", "admissions are")} waiting for your answer`
    ),
    // Requests from outside. Those from a chat wait in that chat.
    waiting(
      db
        .from("ai_actions")
        .select("*", only)
        .eq("status", "proposed")
        .eq("source", "webhook")
        .gt("expires_at", new Date().toISOString()),
      "ai-requests",
      "/admin/ai/actions",
      (n) => `${some(n, "AI request needs", "AI requests need")} your Confirm`
    ),
    waiting(
      db
        .from("school_documents")
        .select("*", only)
        .eq("status", "failed")
        .neq("audience", "teacher")
        .is("deleted_at", null),
      "documents",
      "/admin/ai/documents",
      (n) => `${some(n, "school document", "school documents")} could not be read`
    ),
  ]);
}

async function attendanceToMark(teacherId: string) {
  const today = schoolDay();
  if (isWeekend(today)) return [];
  const sections = await listActiveHeadSections(teacherId);
  if (sections.length === 0) return [];
  const marked = await Promise.all(
    sections.map(async ({ sectionId }) => {
      const { count, error } = await createSupabaseAdmin()
        .from("student_attendance")
        .select("*", { count: "exact", head: true })
        .eq("section_id", sectionId)
        .eq("date", today);
      if (error) throw error;
      return Boolean(count);
    })
  );
  return sections
    .filter((_, n) => !marked[n])
    .map((section) => ({
      id: `attendance-${section.sectionId}`,
      text: `Today's attendance of ${section.className} – ${section.sectionName} is not marked`,
      href: "/teacher/attendance",
    }));
}

/** Tests of today and tomorrow, and older ones of this month without marks. */
async function testsToDo(teacherId: string) {
  const [today, tomorrow] = [schoolDay(), schoolDay(1)];
  const { data, error } = await createSupabaseAdmin()
    .from("tests")
    .select("id, title, test_date, test_marks(id)")
    .eq("teacher_id", teacherId)
    .gte("test_date", schoolDay(-30))
    .lte("test_date", tomorrow)
    .order("test_date")
    .limit(1, { referencedTable: "test_marks" });
  if (error) throw error;
  return data.flatMap((test) => {
    const date = test.test_date ?? "";
    const text =
      date === tomorrow
        ? `“${test.title}” is tomorrow`
        : date === today
          ? `“${test.title}” is today`
          : test.test_marks.length === 0
            ? `“${test.title}” has no marks yet`
            : null;
    return text ? [{ id: test.id, text, href: `/teacher/tests/${test.id}` }] : [];
  });
}

export function listTeacherNotifications(teacherId: string, profileId: string) {
  return collect([
    attendanceToMark(teacherId),
    testsToDo(teacherId),
    waiting(
      createSupabaseAdmin()
        .from("school_documents")
        .select("*", { count: "exact", head: true })
        .eq("status", "failed")
        .eq("audience", "teacher")
        .eq("created_by", profileId)
        .is("deleted_at", null),
      "documents",
      "/teacher/documents",
      (n) => `${some(n, "document", "documents")} of yours could not be read`
    ),
  ]);
}
