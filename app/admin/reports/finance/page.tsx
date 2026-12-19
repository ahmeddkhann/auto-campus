import Link from "next/link";
import { connection } from "next/server";

import { FinanceSummary } from "@/app/admin/reports/finance/finance-summary";
import { AiOffNote } from "@/components/reports/ai-off-note";
import { MonthsChart, PartsChart } from "@/components/reports/charts";
import { PrintButton, PrintSheet, SheetTable } from "@/components/reports/print-sheet";
import {
  buttonPrimaryClassName,
  buttonSecondaryClassName,
  cardClassName,
  fieldClassName,
  labelClassName,
} from "@/components/ui/field";
import { FormAlert } from "@/components/ui/form-alert";
import { isFeatureOn } from "@/lib/ai/open";
import { getAiSettings } from "@/lib/dal/ai";
import { getFinancialReport } from "@/lib/reports/finance";
import { formatMoney, monthKey, monthName, monthNumber, periodName } from "@/lib/reports/period";
import { getSchool } from "@/lib/reports/school";

export const instant = false;

export default async function FinancialReportPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  await connection(); // The month shown first depends on today.
  const today = new Date();
  const now = monthNumber(today.getFullYear(), today.getMonth() + 1);
  const params = await searchParams;
  const from = params.from || monthKey(now);
  const period = { from, to: params.to || (params.from ? from : monthKey(now)) };

  const [report, school, ai] = await Promise.all([
    getFinancialReport(period),
    getSchool(),
    getAiSettings(),
  ]);

  // Five years back, and a year ahead for salaries recorded early.
  const months = Array.from({ length: 72 }, (_, index) => monthKey(now + 12 - index));
  const january = now - today.getMonth();
  const quick = [
    { label: "This month", from: now, to: now },
    { label: "Last month", from: now - 1, to: now - 1 },
    { label: "This year", from: january, to: january + 11 },
    { label: "Last 12 months", from: now - 11, to: now },
  ];

  return (
    <div className="space-y-6">
      <section className={`${cardClassName} space-y-4 print:hidden`}>
        <form className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          {(["from", "to"] as const).map((name) => (
            <div key={name}>
              <label htmlFor={name} className={labelClassName}>
                {name === "from" ? "First month" : "Last month"}
              </label>
              <select
                key={period[name]}
                id={name}
                name={name}
                defaultValue={period[name]}
                className={fieldClassName}
              >
                {months.map((month) => (
                  <option key={month} value={month}>
                    {monthName(month)}
                  </option>
                ))}
              </select>
            </div>
          ))}
          <button type="submit" className={buttonPrimaryClassName}>
            Show report
          </button>
        </form>
        <div className="flex flex-wrap gap-2">
          {quick.map(({ label, ...choice }) => (
            <Link
              key={label}
              href={`/admin/reports/finance?from=${monthKey(choice.from)}&to=${monthKey(choice.to)}`}
              className={buttonSecondaryClassName}
            >
              {label}
            </Link>
          ))}
        </div>
      </section>

      {"error" in report ? (
        <FormAlert error={report.error} />
      ) : (
        <>
          <div className="flex justify-end">
            <PrintButton fileName={`Financial report ${periodName(period)}`} />
          </div>
          <PrintSheet
            school={school}
            title="Financial report"
            subtitle={`${periodName(period)} · made on ${today.toLocaleDateString("en-GB", { dateStyle: "long" })}`}
          >
            <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3 print:grid-cols-3">
              {[
                ["Income", report.income.total],
                ["Spending", report.spending.total],
                [report.balance < 0 ? "Loss" : "Profit", Math.abs(report.balance)],
              ].map(([label, value]) => (
                <div key={label} className="rounded-lg border border-zinc-300 p-3">
                  <dt className="text-zinc-600">{label}</dt>
                  <dd className="mt-1 text-2xl font-semibold break-words">
                    {formatMoney(Number(value))}
                  </dd>
                </div>
              ))}
            </dl>

            {isFeatureOn(ai, "reports") ? (
              <FinanceSummary key={`${period.from} ${period.to}`} period={period} />
            ) : (
              <AiOffNote>
                The report works without AI. Switch AI on to add a written summary.
              </AiOffNote>
            )}

            <div className="grid gap-6 md:grid-cols-2 print:grid-cols-2">
              <Figures
                title="Income"
                rows={[
                  ["Fees received", report.income.fees],
                  ["Fines received", report.income.fines],
                ]}
                total={report.income.total}
              />
              <Figures
                title="Spending"
                rows={[
                  ["Salaries", report.spending.salaries],
                  ["Bonuses", report.spending.bonuses],
                  ["Maintenance", report.spending.maintenance],
                ]}
                total={report.spending.total}
              />
            </div>

            <Figures
              title="Fees of this period"
              rows={[
                ["Charged, after scholarships", report.fees.charged],
                ["Scholarships given", report.fees.scholarships],
                ["Still unpaid", report.fees.outstanding],
                ["Students who still owe", report.fees.studentsOwing],
              ]}
            />

            {report.byMonth.length > 1 ? (
              <section className="space-y-4">
                <MonthsChart months={report.byMonth} />
                <SheetTable
                  columns={[
                    { key: "month", label: "Month" },
                    { key: "income", label: "Income", money: true },
                    { key: "spending", label: "Spending", money: true },
                    { key: "balance", label: "Balance", money: true },
                  ]}
                  rows={report.byMonth.map((row) => ({
                    ...row,
                    month: monthName(row.month),
                  }))}
                  footer={{
                    month: "Total",
                    income: report.income.total,
                    spending: report.spending.total,
                    balance: report.balance,
                  }}
                />
              </section>
            ) : null}

            {report.maintenanceByCategory.length > 0 ? (
              <PartsChart
                title="Maintenance by category"
                parts={report.maintenanceByCategory.map(({ category, amount }) => ({
                  label: category,
                  amount,
                }))}
              />
            ) : null}

            <p className="text-xs text-zinc-600">
              Fees and fines count in the month they were received. Salaries and
              maintenance count in the month they were recorded for.
            </p>
          </PrintSheet>
        </>
      )}
    </div>
  );
}

function Figures({
  title,
  rows,
  total,
}: {
  title: string;
  rows: [string, number][];
  total?: number;
}) {
  return (
    <section className="break-inside-avoid">
      <h3 className="font-semibold">{title}</h3>
      <dl className="mt-2">
        {rows.map(([label, value]) => (
          <div
            key={label}
            className="flex justify-between gap-4 border-b border-zinc-200 py-1.5"
          >
            <dt>{label}</dt>
            <dd className="tabular-nums">{formatMoney(value)}</dd>
          </div>
        ))}
        {total === undefined ? null : (
          <div className="flex justify-between gap-4 py-1.5 font-semibold">
            <dt>Total</dt>
            <dd className="tabular-nums">{formatMoney(total)}</dd>
          </div>
        )}
      </dl>
    </section>
  );
}
