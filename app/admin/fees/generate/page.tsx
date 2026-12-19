import Link from "next/link";

import { GenerateFeesForm } from "@/app/admin/fees/generate/generate-form";
import { listClassesWithSections } from "@/lib/dal/classes";

export const instant = false;

export default async function GenerateFeesPage() {
  const classes = await listClassesWithSections();

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <Link
        href="/admin/fees/structures"
        className="text-sm font-medium text-blue-600"
      >
        ← Fee structures
      </Link>
      <p className="text-sm text-zinc-500">
        Create monthly fee records for active students. Tuition comes from class
        fee structures; transport comes from the student&apos;s assigned
        vehicle monthly fee. Active scholarships discount tuition only.
      </p>
      <GenerateFeesForm classes={classes.map(({ id, name }) => ({ id, name }))} />
    </div>
  );
}
