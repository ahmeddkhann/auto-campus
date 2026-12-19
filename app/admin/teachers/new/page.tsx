import Link from "next/link";

import { TeacherForm } from "@/components/forms/teacher-form";

export const instant = false;

export default function NewTeacherPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <Link href="/admin/teachers" className="text-sm font-medium text-blue-600">
        ← Back to teachers
      </Link>
      <p className="text-sm text-zinc-500">
        Create a login for a teacher. We email them their password. Afterwards, open
        Classes and press Manage on a section to give them a class.
      </p>
      <TeacherForm mode="create" />
    </div>
  );
}
