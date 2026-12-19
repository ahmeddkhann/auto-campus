import Link from "next/link";
import { redirect } from "next/navigation";

import { cardClassName } from "@/components/ui/field";
import { PageActions } from "@/components/ui/page-actions";
import { getTeacherIdForAuth } from "@/lib/dal/auth";
import { listPapers } from "@/lib/dal/papers";

export const instant = false;

export default async function PapersPage() {
  const teacherId = await getTeacherIdForAuth();
  if (!teacherId) redirect("/login?next=/teacher/papers");
  const papers = await listPapers(teacherId);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-zinc-500">
          Question papers written with AI. Only you can see them.
        </p>
        <PageActions href="/teacher/papers/new" label="New paper" tone="teacher" />
      </div>

      <div className={cardClassName}>
        {papers.length === 0 ? (
          <p className="text-sm text-zinc-500">No papers yet.</p>
        ) : (
          <ul className="divide-y divide-zinc-100 dark:divide-zinc-900">
            {papers.map((paper) => (
              <li
                key={paper.id}
                className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3 text-sm"
              >
                <div className="min-w-0">
                  <Link
                    href={`/teacher/papers/${paper.id}`}
                    className="font-medium break-words text-emerald-600 hover:underline dark:text-emerald-400"
                  >
                    {paper.title}
                  </Link>
                  <p className="text-zinc-500">
                    {paper.subjects?.name ?? "Subject"} · {paper.sections?.classes?.name}{" "}
                    {paper.sections?.name} · {Number(paper.total_marks)} marks ·{" "}
                    {new Date(paper.created_at).toLocaleDateString("en-GB", {
                      dateStyle: "medium",
                    })}
                  </p>
                </div>
                {paper.test_id ? (
                  <Link
                    href={`/teacher/tests/${paper.test_id}`}
                    className="font-medium text-emerald-600 dark:text-emerald-400"
                  >
                    Enter marks
                  </Link>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
