/** A run of whole months, such as a term. Months are "2026-04". */
export type Period = { from: string; to: string };

const MONTH = /^(20\d\d)-(0[1-9]|1[0-2])$/;
/** More would not fit on a chart. */
export const MAX_MONTHS = 24;

/** Counts months, so that two of them can be compared and subtracted. */
export function monthNumber(year: number, month: number) {
  return year * 12 + month - 1;
}

function parseMonth(value: string) {
  const [, year, month] = value.match(MONTH) ?? [];
  return year ? monthNumber(Number(year), Number(month)) : null;
}

export function monthKey(number: number) {
  return `${Math.floor(number / 12)}-${String((number % 12) + 1).padStart(2, "0")}`;
}

/** Returns the month numbers of a period, or what is wrong with it. */
export function monthsOf({ from, to }: Period): number[] | { error: string } {
  const first = parseMonth(from);
  const last = parseMonth(to);
  if (first === null || last === null) {
    return { error: "Please pick a first and last month." };
  }
  if (last < first) return { error: "The last month is before the first one." };
  if (last - first >= MAX_MONTHS) {
    return { error: `Please pick ${MAX_MONTHS} months or fewer.` };
  }
  return Array.from({ length: last - first + 1 }, (_, index) => first + index);
}

const NAME = new Intl.DateTimeFormat("en", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

export function monthName(key: string) {
  return NAME.format(new Date(`${key}-01T00:00:00Z`));
}

export function periodName({ from, to }: Period) {
  return from === to ? monthName(from) : `${monthName(from)} to ${monthName(to)}`;
}

/** Whole amounts stay short. Others always show both decimals. */
export function formatMoney(value: number) {
  return value.toLocaleString("en", {
    minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
    maximumFractionDigits: 2,
  });
}
