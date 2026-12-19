import Link from "next/link";

import { AdminCreateForm } from "./admin-create-form";

export const instant = false;

export default function NewAdminPage() {
  return (
    <div className="mx-auto max-w-xl space-y-4">
      <Link href="/admin/admins" className="text-sm font-medium text-blue-600">
        ← Back to admins
      </Link>
      <p className="text-sm text-zinc-500">
        Create a login for another admin. We email them their password. Each time they
        sign in, they also enter a code from their email.
      </p>
      <AdminCreateForm />
    </div>
  );
}
