import { ListMaker } from "@/app/admin/reports/lists/list-maker";
import { AiOffNote } from "@/components/reports/ai-off-note";
import { isFeatureOn } from "@/lib/ai/open";
import { getAiSettings } from "@/lib/dal/ai";
import { getSchool } from "@/lib/reports/school";

export const instant = false;

export default async function ListsPage() {
  const [settings, school] = await Promise.all([getAiSettings(), getSchool()]);

  return (
    <div className="space-y-6">
      <p className="text-sm text-zinc-500 print:hidden">
        Say which list you need. The AI picks the list and its filters, and the
        app fills it from your records.
      </p>
      {isFeatureOn(settings, "reports") ? (
        <ListMaker school={school} />
      ) : (
        <AiOffNote>This page needs AI, which is switched off.</AiOffNote>
      )}
    </div>
  );
}
