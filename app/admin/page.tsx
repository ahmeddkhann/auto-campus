import Link from "next/link";
import { connection } from "next/server";

import { buttonSecondaryClassName, cardClassName } from "@/components/ui/field";
import { getDashboardCounts, listRecentActivity } from "@/lib/dal/dashboard";

export const instant = false;

const QUICK_ACTIONS = [
  { label: "Add a student", href: "/admin/students/new" },
  { label: "Add a teacher", href: "/admin/teachers/new" },
  { label: "Take a fee payment", href: "/admin/fees/collection" },
  { label: "Create monthly fees", href: "/admin/fees/generate" },
  { label: "Mark teacher attendance", href: "/admin/attendance/teachers" },
  { label: "Change the website", href: "/admin/website" },
];

const when = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
  timeZone: "Asia/Karachi",
});

export default async function AdminDashboardPage() {
  // The numbers are read for each visit, never while the page is prepared.
  await connection();

  const [counts, activity] = await Promise.all([
    getDashboardCounts(),
    // The rest of the page is still useful without the list.
    listRecentActivity().catch((error) => {
      console.error("Could not load the recent activity:", error);
      return null;
    }),
  ]);

  const cards = [
    { label: "Students", value: counts.students, href: "/admin/students" },
    { label: "Teachers", value: counts.teachers, href: "/admin/teachers" },
    { label: "Classes", value: counts.classes, href: "/admin/classes" },
    { label: "Subjects", value: counts.subjects, href: "/admin/subjects" },
    { label: "Vehicles", value: counts.vehicles, href: "/admin/vehicles" },
    { label: "Admins", value: counts.admins, href: "/admin/admins" },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold">Overview</h2>
        <p className="mt-1 text-sm text-zinc-500">
          What is waiting for you, and what happened lately.
        </p>
      </div>

      {counts.pending ? (
        <Link
          href="/admin/admissions?status=pending"
          className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-300 bg-amber-50 px-5 py-4 text-amber-900 transition hover:border-amber-400 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200"
        >
          <span className="font-semibold">
            {counts.pending === 1
              ? "1 admission is waiting for your answer"
              : `${counts.pending} admissions are waiting for your answer`}
          </span>
          <span className="text-sm font-medium underline">Review</span>
        </Link>
      ) : (
        <p className="rounded-2xl border border-zinc-200 bg-white px-5 py-4 text-sm text-zinc-500 dark:border-zinc-800 dark:bg-zinc-950">
          {counts.pending === 0
            ? "No admissions are waiting."
            : "The waiting admissions could not be counted. Please refresh the page."}
        </p>
      )}

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-3">
        {cards.map((card) => (
          <Link
            key={card.href}
            href={card.href}
            className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm transition hover:border-blue-300 dark:border-zinc-800 dark:bg-zinc-950"
          >
            <p className="text-sm text-zinc-500">{card.label}</p>
            <p className="mt-2 text-3xl font-semibold">{card.value ?? "—"}</p>
          </Link>
        ))}
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-3">
        <section className={`${cardClassName} lg:col-span-2`}>
          <h3 className="font-semibold">Recent activity</h3>
          {activity?.length ? (
            <ul className="mt-3 divide-y divide-zinc-100 dark:divide-zinc-900">
              {activity.map((item) => (
                <li key={item.id}>
                  <Link
                    href={item.href}
                    className="flex flex-col gap-0.5 py-3 text-sm hover:text-blue-600 sm:flex-row sm:justify-between sm:gap-4"
                  >
                    <span className="min-w-0 break-words">{item.text}</span>
                    <time
                      dateTime={item.at}
                      className="shrink-0 text-zinc-500"
                    >
                      {when.format(new Date(item.at))}
                    </time>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-zinc-500">
              {activity
                ? "Nothing yet. New admissions, students, teachers and fee payments show up here."
                : "This list could not be loaded. Please refresh the page."}
            </p>
          )}
        </section>

        <section className={cardClassName}>
          <h3 className="font-semibold">Quick actions</h3>
          <div className="mt-3 grid gap-2">
            {QUICK_ACTIONS.map((action) => (
              <Link
                key={action.href}
                href={action.href}
                className={buttonSecondaryClassName}
              >
                {action.label}
              </Link>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
