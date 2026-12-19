import Link from "next/link";
import { connection } from "next/server";

import { SendReminders } from "@/app/admin/fees/reminders/send-reminders";
import { cardClassName, fieldClassName } from "@/components/ui/field";
import { listClassesWithSections } from "@/lib/dal/classes";
import { planReminders, PARENTS_PER_RUN } from "@/lib/fees/reminders";
import { formatMoney } from "@/lib/reports/period";

export const instant = false;

export default async function FeeRemindersPage({
  searchParams,
}: {
  searchParams: Promise<{ class?: string }>;
}) {
  await connection();
  const classes = await listClassesWithSections();
  const asked = (await searchParams).class;
  const classId = classes.find(({ id }) => id === asked)?.id;
  const plan = await planReminders({ classId });

  return (
    <div className="space-y-6">
      <p className="text-sm text-zinc-500">
        Emails parents about fees past their due date, one email per parent for
        all their children. A parent hears about the same fee at most once a week.
      </p>

      <form className="flex flex-col gap-3 sm:flex-row">
        <select
          name="class"
          aria-label="Class"
          defaultValue={classId ?? ""}
          className={`${fieldClassName} sm:max-w-xs`}
        >
          <option value="">All classes</option>
          {classes.map(({ id, name }) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
        <button
          type="submit"
          className="rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-900"
        >
          Filter
        </button>
      </form>

      {"error" in plan ? (
        <p role="alert" className={`${cardClassName} text-sm break-words`}>
          {plan.error}
        </p>
      ) : (
        <>
          <section className={`${cardClassName} space-y-4`}>
            <h2 className="font-semibold">
              Parents to email: {plan.parents.length}
            </h2>
            {plan.waiting > 0 ? (
              <p className="text-sm text-zinc-500">
                One run emails at most {PARENTS_PER_RUN} parents. {plan.waiting}{" "}
                more are left for the next run.
              </p>
            ) : null}
            {plan.parents.length > 0 ? (
              <ul className="divide-y divide-zinc-200 text-sm dark:divide-zinc-800">
                {plan.parents.map(({ email, students, fees, total }) => (
                  <li
                    key={email}
                    className="flex flex-col gap-1 py-3 sm:flex-row sm:justify-between sm:gap-6"
                  >
                    <div className="min-w-0">
                      <p className="font-medium break-words">{students.join(", ")}</p>
                      <p className="break-words text-zinc-500">{email}</p>
                    </div>
                    <p className="shrink-0">
                      {formatMoney(total)}{" "}
                      <span className="text-zinc-500">
                        in {fees.length} {fees.length === 1 ? "fee" : "fees"}
                      </span>
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-zinc-500">
                Nobody needs a reminder right now.
              </p>
            )}
            <SendReminders
              key={classId ?? ""}
              feeIds={plan.parents.flatMap(({ fees }) => fees.map(({ id }) => id))}
              parents={plan.parents.length}
            />
          </section>

          <LeftOut title="No confirmed guardian email" students={plan.noEmail}>
            Open the student under{" "}
            <Link
              href="/admin/students"
              className="font-medium text-blue-600 hover:underline dark:text-blue-400"
            >
              Students
            </Link>{" "}
            to add one.
          </LeftOut>
          <LeftOut title="Reminded in the last 7 days" students={plan.reminded} />
        </>
      )}
    </div>
  );
}

function LeftOut({
  title,
  students,
  children,
}: {
  title: string;
  students: string[];
  children?: React.ReactNode;
}) {
  if (students.length === 0) return null;
  return (
    <section className={cardClassName}>
      <h2 className="font-semibold">
        {title}: {students.length}
      </h2>
      {children ? <p className="mt-1 text-sm text-zinc-500">{children}</p> : null}
      <ul className="mt-3 list-disc space-y-1 pl-5 text-sm">
        {students.map((student) => (
          <li key={student} className="break-words">
            {student}
          </li>
        ))}
      </ul>
    </section>
  );
}
