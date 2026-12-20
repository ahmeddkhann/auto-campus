import Link from "next/link";

import { ConfirmButton } from "@/components/ui/confirm-button";
import { deleteSupportStaff } from "@/actions/staff";
import {
  buttonSecondaryClassName,
  cardClassName,
  fieldClassName,
} from "@/components/ui/field";
import { PageActions } from "@/components/ui/page-actions";
import { listSupportStaff } from "@/lib/dal/staff";
import { SortFields, SortHeader } from "@/components/ui/sort-header";
import { sortRows, type SortParams } from "@/lib/utils/sort-rows";

export const instant = false;

export default async function SupportStaffPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string } & SortParams>;
}) {
  const params = await searchParams;
  const staff = await listSupportStaff(params.q);
  const sorted = sortRows(staff, params, {
    name: (row) => row.full_name,
    designation: (row) => row.designation,
    salary: (row) => Number(row.salary),
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-zinc-500">
          Guards, cleaners, office staff and others. They do not sign in here; the list is used for salaries.
        </p>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/admin/staff/principal"
            className={buttonSecondaryClassName}
          >
            Principal
          </Link>
          <PageActions href="/admin/staff/new" label="Add staff" />
        </div>
      </div>

      <form className="flex gap-2">
        <SortFields {...params} />
        <input
          name="q"
          defaultValue={params.q ?? ""}
          placeholder="Search by name, phone or job"
          className={`max-w-md ${fieldClassName}`}
        />
        <button
          type="submit"
          className="rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium hover:bg-zinc-100 dark:border-zinc-700"
        >
          Search
        </button>
      </form>

      <div className={cardClassName}>
        {staff.length === 0 ? (
          <p className="text-sm text-zinc-500">No support staff yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="border-b border-zinc-200 text-zinc-500 dark:border-zinc-800">
                <tr>
                  <SortHeader column="name" label="Name" params={params} />
                  <SortHeader column="designation" label="Designation" params={params} />
                  <th className="px-3 py-2 font-medium">Phone</th>
                  <SortHeader column="salary" label="Salary" params={params} />
                  <th className="px-3 py-2 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {sorted.map((row) => (
                  <tr
                    key={row.id}
                    className="border-b border-zinc-100 dark:border-zinc-900"
                  >
                    <td className="px-3 py-3 font-medium">{row.full_name}</td>
                    <td className="px-3 py-3">{row.designation || "—"}</td>
                    <td className="px-3 py-3">{row.phone || "—"}</td>
                    <td className="px-3 py-3">{Number(row.salary).toFixed(2)}</td>
                    <td className="px-3 py-3">
                      <div className="flex gap-2">
                        <Link
                          href={`/admin/staff/${row.id}`}
                          className={buttonSecondaryClassName}
                        >
                          Edit
                        </Link>
                        <ConfirmButton
                          action={deleteSupportStaff}
                          fields={{ id: row.id }}
                          question={`Delete ${row.full_name}?`}
                        />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
