import Link from "next/link";
import { redirect } from "next/navigation";
import { z } from "zod";

import { PaperEditor } from "@/app/teacher/papers/[id]/paper-editor";
import { getTeacherIdForAuth } from "@/lib/dal/auth";
import { getPaper } from "@/lib/dal/papers";
import { getSchool } from "@/lib/reports/school";
import { getMaterialUrl } from "@/lib/storage/study-material";

export const instant = false;

export default async function PaperPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const teacherId = await getTeacherIdForAuth();
  if (!teacherId) redirect("/login?next=/teacher/papers");
  const paper = z.uuid().safeParse(id).success ? await getPaper(id, teacherId) : null;
  if (!paper) redirect("/teacher/papers");
  const [school, materialUrl] = await Promise.all([
    getSchool(),
    getMaterialUrl(paper.source_path),
  ]);

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <Link
        href="/teacher/papers"
        className="inline-block text-sm font-medium text-emerald-600 print:hidden dark:text-emerald-400"
      >
        ← Papers
      </Link>
      <PaperEditor
        school={school}
        paper={{
          id: paper.id,
          title: paper.title,
          questions: paper.questions,
          testId: paper.test_id,
          place: [
            `${paper.sections?.classes?.name ?? ""} ${paper.sections?.name ?? ""}`.trim(),
            paper.subjects?.name,
          ]
            .filter(Boolean)
            .join(" · "),
          materialUrl,
        }}
      />
    </div>
  );
}
