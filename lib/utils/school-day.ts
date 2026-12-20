const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi" });

/** The date at the school as YYYY-MM-DD. `shift` is a number of days from now. */
export function schoolDay(shift = 0, now = Date.now()) {
  return day.format(now + shift * 24 * 60 * 60 * 1000);
}

export function isWeekend(date: string) {
  return [0, 6].includes(new Date(`${date}T00:00:00Z`).getUTCDay());
}
