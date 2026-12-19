import Link from "next/link";
import { redirect } from "next/navigation";

import { GenerateForm } from "@/app/teacher/papers/new/generate-form";
import { cardClassName } from "@/components/ui/field";
import { PROVIDERS } from "@/lib/ai/catalogue";
import { isFeatureOn } from "@/lib/ai/open";
import { getAiSettings } from "@/lib/dal/ai";
import { getTeacherIdForAuth } from "@/lib/dal/auth";
import { listAssignedSubjects } from "@/lib/dal/teacher-panel";
import { MATERIAL_TYPES } from "@/lib/papers/questions";

export const instant = false;

export default async function NewPaperPage() {
  const teacherId = await getTeacherIdForAuth();
  if (!teacherId) redirect("/login?next=/teacher/papers/new");
  const [subjects, settings] = await Promise.all([
    listAssignedSubjects(teacherId),
    getAiSettings(),
  ]);

  const problem =
    !settings.provider || !isFeatureOn(settings, "papers")
      ? "AI is switched off. An admin can switch it on in AI settings. Tests can still be created by hand."
      : subjects.length === 0
        ? "You have no subjects yet. Please ask the school office to give you one."
        : null;
  const reads = settings.provider
    ? PROVIDERS[settings.provider].models[settings.level].reads
    : [];
  const fileTypes = Object.entries(MATERIAL_TYPES)
    .filter(([, { needs }]) => !needs || reads.includes(needs))
    .map(([type]) => type);

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <Link
        href="/teacher/papers"
        className="inline-block text-sm font-medium text-emerald-600 dark:text-emerald-400"
      >
        ← Papers
      </Link>
      {problem ? (
        <p className={`${cardClassName} text-sm text-zinc-500`}>{problem}</p>
      ) : (
        <GenerateForm
          fileTypes={fileTypes}
          subjects={subjects.map((row) => ({
            sectionId: row.sectionId,
            subjectId: row.subjectId,
            label: `${row.className} ${row.sectionName} – ${row.subjectName}`,
          }))}
        />
      )}
    </div>
  );
}
