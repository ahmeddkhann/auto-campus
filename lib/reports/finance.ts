import "server-only";

import { monthKey, monthNumber, monthsOf, type Period } from "@/lib/reports/period";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { allRows } from "@/lib/supabase/all-rows";

/** Adds money in hundredths, so long sums have no rounding errors. */
export function sumMoney(values: Iterable<number | string>) {
  let total = 0;
  for (const value of values) total += Math.round(Number(value) * 100);
  return total / 100;
}

export type FinancialReport = NonNullable<
  Exclude<Awaited<ReturnType<typeof getFinancialReport>>, { error: string }>
>;

/**
 * Income and spending of whole months. Every figure is worked out here, from
 * the database.
 *
 * Money received counts in the month it was received. Salaries and expenses
 * count in the month they were recorded for.
 */
export async function getFinancialReport(period: Period) {
  const months = monthsOf(period);
  if ("error" in months) return months;

  const first = months[0];
  const last = months.at(-1)!;
  const start = `${monthKey(first)}-01`;
  const end = `${monthKey(last + 1)}-01`;
  const years = [Math.floor(first / 12), Math.floor(last / 12)];
  const inPeriod = (row: { year: number; month: number }) => {
    const number = monthNumber(row.year, row.month);
    return number >= first && number <= last;
  };

  const supabase = createSupabaseAdmin();
  const [payments, fines, allSalaries, allExpenses, allFees] = await Promise.all([
    allRows((from, to) =>
      supabase
        .from("fee_payments")
        .select("amount_paid, payment_date")
        .gte("payment_date", start)
        .lt("payment_date", end)
        .order("id")
        .range(from, to)
    ),
    allRows((from, to) =>
      supabase
        .from("student_fines")
        .select("amount, paid_at")
        .eq("is_paid", true)
        .gte("paid_at", start)
        .lt("paid_at", end)
        .order("id")
        .range(from, to)
    ),
    allRows((from, to) =>
      supabase
        .from("salary_payments")
        .select("base_salary, bonus, month, year")
        .gte("year", years[0])
        .lte("year", years[1])
        .order("id")
        .range(from, to)
    ),
    allRows((from, to) =>
      supabase
        .from("maintenance_costs")
        .select("amount, category, month, year")
        .gte("year", years[0])
        .lte("year", years[1])
        .order("id")
        .range(from, to)
    ),
    allRows((from, to) =>
      supabase
        .from("student_fees")
        .select(
          "student_id, net_amount, scholarship_discount, month, year, fee_payments(amount_paid)"
        )
        .gte("year", years[0])
        .lte("year", years[1])
        .order("id")
        .range(from, to)
    ),
  ]);
  const salaries = allSalaries.filter(inPeriod);
  const expenses = allExpenses.filter(inPeriod);
  const fees = allFees.filter(inPeriod);

  const byMonth = months.map((number) => {
    const key = monthKey(number);
    const ofMonth = (row: { year: number; month: number }) =>
      monthNumber(row.year, row.month) === number;
    const income = sumMoney([
      ...payments.filter((row) => row.payment_date?.startsWith(key)).map((row) => row.amount_paid),
      ...fines.filter((row) => row.paid_at?.startsWith(key)).map((row) => row.amount),
    ]);
    const spending = sumMoney([
      ...salaries.filter(ofMonth).flatMap((row) => [row.base_salary, row.bonus]),
      ...expenses.filter(ofMonth).map((row) => row.amount),
    ]);
    return { month: key, income, spending, balance: sumMoney([income, -spending]) };
  });

  const categories = new Map<string, number[]>();
  for (const row of expenses) {
    const name = row.category?.trim() || "Other";
    categories.set(name, [...(categories.get(name) ?? []), Number(row.amount)]);
  }

  const open = fees
    .map((fee) => ({
      student: fee.student_id,
      left: sumMoney([
        fee.net_amount,
        ...fee.fee_payments.map((payment) => -Number(payment.amount_paid)),
      ]),
    }))
    .filter((fee) => fee.left > 0);

  const feeIncome = sumMoney(payments.map((row) => row.amount_paid));
  const fineIncome = sumMoney(fines.map((row) => row.amount));
  const baseSalaries = sumMoney(salaries.map((row) => row.base_salary));
  const bonuses = sumMoney(salaries.map((row) => row.bonus));
  const maintenance = sumMoney(expenses.map((row) => row.amount));
  const income = sumMoney([feeIncome, fineIncome]);
  const spending = sumMoney([baseSalaries, bonuses, maintenance]);

  return {
    income: { fees: feeIncome, fines: fineIncome, total: income },
    spending: { salaries: baseSalaries, bonuses, maintenance, total: spending },
    balance: sumMoney([income, -spending]),
    fees: {
      charged: sumMoney(fees.map((fee) => fee.net_amount)),
      outstanding: sumMoney(open.map((fee) => fee.left)),
      studentsOwing: new Set(open.map((fee) => fee.student)).size,
      scholarships: sumMoney(fees.map((fee) => fee.scholarship_discount)),
    },
    maintenanceByCategory: [...categories]
      .map(([category, amounts]) => ({ category, amount: sumMoney(amounts) }))
      .sort((a, b) => b.amount - a.amount),
    byMonth,
  };
}
