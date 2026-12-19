"use client";

import { useState } from "react";

import { formatMoney, monthName } from "@/lib/reports/period";

const compact = new Intl.NumberFormat("en", {
  notation: "compact",
  maximumFractionDigits: 1,
});
const axisLabel = (value: number, top: number) =>
  top < 10_000 ? formatMoney(value) : compact.format(value);

/** A round number at or above the highest value, and steps up to it. */
function scale(highest: number) {
  const rough = Math.max(highest, 1) / 4;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step =
    [1, 2, 2.5, 5, 10].map((size) => size * power).find((size) => size >= rough) ??
    10 * power;
  const count = Math.max(1, Math.ceil(highest / step));
  return Array.from({ length: count + 1 }, (_, index) => index * step);
}

const WIDTH = 640;
const HEIGHT = 240;
const LEFT = 48;
const BOTTOM = 24;
const TOP = 8;

/** A column that is round at the top and square where it stands. */
function column(x: number, y: number, width: number, height: number) {
  const r = Math.min(4, width / 2, height);
  return `M${x},${y + height}V${y + r}Q${x},${y} ${x + r},${y}H${x + width - r}Q${x + width},${y} ${x + width},${y + r}V${y + height}Z`;
}

/** Income beside spending for each month. The same figures are in the table. */
export function MonthsChart({
  months,
}: {
  months: { month: string; income: number; spending: number }[];
}) {
  const [active, setActive] = useState<number | null>(null);
  const ticks = scale(Math.max(...months.flatMap((m) => [m.income, m.spending])));
  const top = ticks.at(-1)!;
  const plot = HEIGHT - TOP - BOTTOM;
  const y = (value: number) => TOP + plot - (value / top) * plot;
  const band = (WIDTH - LEFT) / months.length;
  const bar = Math.min(24, (band * 0.7 - 2) / 2);
  const everyNth = Math.ceil(months.length / 8);
  const shown = active === null ? null : months[active];

  return (
    <figure className="max-w-3xl break-inside-avoid">
      <figcaption className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <span className="font-semibold">Income and spending by month</span>
        <span className="flex gap-4 text-xs text-zinc-600">
          {[
            ["Income", "var(--series-1)"],
            ["Spending", "var(--series-2)"],
          ].map(([label, colour]) => (
            <span key={label} className="flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="h-2.5 w-2.5 rounded-sm"
                style={{ background: colour }}
              />
              {label}
            </span>
          ))}
        </span>
      </figcaption>
      <div className="relative mt-3">
        {/* Keeps the labels readable: small screens scroll, wide ones do not stretch it. */}
        <div className="overflow-x-auto print:overflow-visible">
          <svg
            viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
            className="w-full min-w-lg print:min-w-0"
            role="img"
            aria-label="Income and spending by month. The table below has the figures."
            onMouseLeave={() => setActive(null)}
          >
            {ticks.map((tick) => (
              <g key={tick}>
                <line
                  x1={LEFT}
                  x2={WIDTH}
                  y1={y(tick)}
                  y2={y(tick)}
                  stroke={tick === 0 ? "#a1a1aa" : "#e4e4e7"}
                />
                <text
                  x={LEFT - 8}
                  y={y(tick) + 4}
                  textAnchor="end"
                  className="fill-zinc-600 text-[11px]"
                >
                  {axisLabel(tick, top)}
                </text>
              </g>
            ))}
            {months.map((month, index) => {
              const middle = LEFT + band * (index + 0.5);
              return (
                <g
                  key={month.month}
                  opacity={active === null || active === index ? 1 : 0.45}
                  onMouseEnter={() => setActive(index)}
                  onClick={() => setActive(index)}
                >
                  <rect
                    x={LEFT + band * index}
                    y={TOP}
                    width={band}
                    height={plot}
                    fill="transparent"
                  />
                  {month.income > 0 ? (
                    <path
                      d={column(middle - bar - 1, y(month.income), bar, TOP + plot - y(month.income))}
                      fill="var(--series-1)"
                    />
                  ) : null}
                  {month.spending > 0 ? (
                    <path
                      d={column(middle + 1, y(month.spending), bar, TOP + plot - y(month.spending))}
                      fill="var(--series-2)"
                    />
                  ) : null}
                  {index % everyNth === 0 ? (
                    <text
                      x={middle}
                      y={HEIGHT - 6}
                      textAnchor="middle"
                      className="fill-zinc-600 text-[11px]"
                    >
                      {monthName(month.month).slice(0, 3)} {month.month.slice(2, 4)}
                    </text>
                  ) : null}
                </g>
              );
            })}
          </svg>
        </div>
        {shown && active !== null ? (
          <div
            className="pointer-events-none absolute top-0 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs shadow-md print:hidden"
            style={active < months.length / 2 ? { right: 0 } : { left: LEFT }}
          >
            <p className="font-semibold">{monthName(shown.month)}</p>
            <p>Income {formatMoney(shown.income)}</p>
            <p>Spending {formatMoney(shown.spending)}</p>
          </div>
        ) : null}
      </div>
    </figure>
  );
}

/** Compares the parts of one total. Every bar carries its own figure. */
export function PartsChart({
  title,
  parts,
}: {
  title: string;
  parts: { label: string; amount: number }[];
}) {
  const highest = Math.max(...parts.map((part) => part.amount), 1);
  return (
    <figure className="break-inside-avoid">
      <figcaption className="font-semibold">{title}</figcaption>
      <ul className="mt-3 space-y-2">
        {parts.map(({ label, amount }) => (
          <li
            key={label}
            className="grid grid-cols-[7rem_1fr] items-center gap-3 sm:grid-cols-[10rem_1fr]"
          >
            <span className="break-words text-zinc-600">{label}</span>
            <span className="flex items-center gap-2">
              <span
                aria-hidden="true"
                className="h-4 rounded-r"
                style={{
                  // Leaves room for the figure beside the longest bar.
                  width: `${(amount / highest) * 70}%`,
                  background: "var(--series-1)",
                }}
              />
              <span className="tabular-nums">{formatMoney(amount)}</span>
            </span>
          </li>
        ))}
      </ul>
    </figure>
  );
}
