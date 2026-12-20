import { AccountSwitch, OffBadge } from "@/app/admin/account-switch";
import { cardClassName } from "@/components/ui/field";
import { PageActions } from "@/components/ui/page-actions";
import { verifySession } from "@/lib/dal/auth";
import { listAdmins } from "@/lib/dal/users";
import { SortFields, SortHeader } from "@/components/ui/sort-header";
import { sortRows, type SortParams } from "@/lib/utils/sort-rows";

export const instant = false;

export default async function AdminAdminsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string } & SortParams>;
}) {
  const params = await searchParams;
  const [admins, { profile: me }] = await Promise.all([
    listAdmins(params.q),
    verifySession(),
  ]);
  const sorted = sortRows(admins, params, {
    name: (row) => row.full_name,
    email: (row) => row.email,
    created: (row) => row.created_at,
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-zinc-500">
          Everyone who can manage the school here. Switch off an admin who
          should no longer sign in.
        </p>
        <PageActions href="/admin/admins/new" label="Add admin" />
      </div>

      <form className="flex gap-2">
        <SortFields {...params} />
        <input
          name="q"
          defaultValue={params.q ?? ""}
          placeholder="Search by name or email"
          className="w-full max-w-md rounded-lg border border-zinc-300 bg-transparent px-3 py-2 text-sm dark:border-zinc-700"
        />
        <button
          type="submit"
          className="rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium hover:bg-zinc-100 dark:border-zinc-700"
        >
          Search
        </button>
      </form>

      <div className={cardClassName}>
        {admins.length === 0 ? (
          <p className="text-sm text-zinc-500">No admins found.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="border-b border-zinc-200 text-zinc-500 dark:border-zinc-800">
                <tr>
                  <SortHeader column="name" label="Name" params={params} />
                  <SortHeader column="email" label="Email" params={params} />
                  <th className="px-3 py-2 font-medium">Phone</th>
                  <SortHeader column="created" label="Created" params={params} />
                  <th className="px-3 py-2 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {sorted.map((admin) => (
                  <tr
                    key={admin.id}
                    className="border-b border-zinc-100 dark:border-zinc-900"
                  >
                    <td className="px-3 py-3 font-medium">
                      {admin.full_name}
                      <OffBadge person={admin} />
                    </td>
                    <td className="px-3 py-3">{admin.email}</td>
                    <td className="px-3 py-3">{admin.phone || "—"}</td>
                    <td className="px-3 py-3">
                      {admin.created_at
                        ? new Date(admin.created_at).toLocaleDateString()
                        : "—"}
                    </td>
                    <td className="px-3 py-3">
                      {admin.id === me?.id ? (
                        <span className="text-zinc-500">This is you</span>
                      ) : (
                        <AccountSwitch
                          person={admin}
                          detail="They are signed out and cannot sign in. Everything they did stays saved."
                        />
                      )}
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
