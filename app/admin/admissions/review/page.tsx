import Link from "next/link";

import { ReviewPanel } from "@/app/admin/admissions/review/review-panel";
import { AiOffNote } from "@/components/reports/ai-off-note";
import { isFeatureOn } from "@/lib/ai/open";
import { listClassesForAdmission } from "@/lib/dal/admissions";
import { getAiSettings } from "@/lib/dal/ai";

export const instant = false;

export default async function AdmissionReviewPage() {
  const [settings, classes] = await Promise.all([
    getAiSettings(),
    listClassesForAdmission(),
  ]);

  return (
    <div className="space-y-6">
      <p className="text-sm text-zinc-500">
        Write your rules, and the AI compares the waiting applications with them.
        Nothing is saved until you confirm. The ages and places of a class are set
        under{" "}
        <Link
          href="/admin/classes"
          className="font-medium text-blue-600 hover:underline dark:text-blue-400"
        >
          Classes
        </Link>
        .
      </p>
      {isFeatureOn(settings, "admission_review") ? (
        <ReviewPanel classes={classes} />
      ) : (
        <AiOffNote>
          This page needs AI, which is switched off. Applications can still be
          reviewed one by one.
        </AiOffNote>
      )}
    </div>
  );
}
