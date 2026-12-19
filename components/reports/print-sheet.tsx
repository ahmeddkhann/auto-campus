"use client";

import { Printer } from "lucide-react";

import { SiteLogo } from "@/components/website/site-logo";
import { buttonPrimaryClassName } from "@/components/ui/field";
import { formatMoney } from "@/lib/reports/period";

export type School = { name: string; logoUrl: string };

/**
 * A page of paper: the same on screen and in the PDF. It stays white in dark
 * mode, and everything around it is left out when printing.
 */
export function PrintSheet({
  school,
  title,
  subtitle,
  children,
}: {
  school: School;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  return (
    <article className="paper rounded-2xl border border-zinc-200 bg-white p-5 text-sm text-zinc-900 shadow-sm sm:p-8 dark:border-zinc-800 print:rounded-none print:border-0 print:p-0 print:shadow-none">
      <header className="flex items-start gap-4 border-b border-zinc-300 pb-4">
        {school.logoUrl ? <SiteLogo logoUrl={school.logoUrl} /> : null}
        <div className="min-w-0">
          <p className="text-sm text-zinc-600">{school.name}</p>
          <h2 className="text-xl font-semibold break-words">{title}</h2>
          {subtitle ? <p className="mt-0.5 text-zinc-600">{subtitle}</p> : null}
        </div>
      </header>
      <div className="mt-5 space-y-6">{children}</div>
    </article>
  );
}

/** Opens the browser's print window, where "Save as PDF" is a choice. */
export function PrintButton({
  fileName,
  label = "Save as PDF or print",
  className = buttonPrimaryClassName,
}: {
  fileName: string;
  label?: string;
  className?: string;
}) {
  return (
    <button
      type="button"
      className={`${className} inline-flex items-center gap-2 print:hidden`}
      onClick={() => {
        // Browsers suggest the page title as the name of the PDF.
        const title = document.title;
        document.title = fileName;
        window.print();
        document.title = title;
      }}
    >
      <Printer className="h-4 w-4" aria-hidden="true" />
      {label}
    </button>
  );
}

export function SheetTable({
  columns,
  rows,
  footer,
}: {
  columns: { key: string; label: string; money?: boolean }[];
  rows: Record<string, string | number | null>[];
  footer?: Record<string, string | number>;
}) {
  const isNumber = (key: string) =>
    rows.length > 0 && rows.every((row) => typeof row[key] === "number");
  const show = (value: string | number | null | undefined, money?: boolean) => {
    if (typeof value !== "number") return value || "—";
    return money
      ? formatMoney(value)
      : value.toLocaleString("en", { maximumFractionDigits: 2 });
  };
  const cell = (key: string) =>
    `px-2 py-1.5 align-top ${isNumber(key) ? "text-right tabular-nums" : "text-left"}`;

  return (
    <div className="overflow-x-auto print:overflow-visible">
      <table className="w-full">
        <thead>
          <tr className="border-b border-zinc-400">
            {columns.map(({ key, label }) => (
              <th key={key} scope="col" className={`${cell(key)} font-semibold`}>
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={index} className="break-inside-avoid border-b border-zinc-200">
              {columns.map(({ key, money }) => (
                <td
                  key={key}
                  // Short values, such as "Class 8 A", stay on one line.
                  className={`${cell(key)} ${String(row[key] ?? "").length <= 12 ? "whitespace-nowrap" : ""}`}
                >
                  {show(row[key], money)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
        {footer ? (
          <tfoot className="[display:table-row-group]">
            <tr className="font-semibold">
              {columns.map(({ key, money }) => (
                <td key={key} className={cell(key)}>
                  {footer[key] === undefined ? "" : show(footer[key], money)}
                </td>
              ))}
            </tr>
          </tfoot>
        ) : null}
      </table>
    </div>
  );
}
