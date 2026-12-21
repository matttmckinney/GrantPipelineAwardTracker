// Calendar math on plain "YYYY-MM-DD" strings, in UTC so time zones never shift a day.

export const toDate = (s: string) => new Date(`${s}T00:00:00Z`);
export const iso = (d: Date) => d.toISOString().slice(0, 10);
export const isIsoDate = (s: unknown): s is string => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(toDate(s).getTime());

export function addDays(s: string, n: number) {
  const d = toDate(s);
  d.setUTCDate(d.getUTCDate() + n);
  return iso(d);
}

export function addMonths(s: string, n: number) {
  const d = toDate(s);
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + n);
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, last));
  return iso(d);
}

export const daysBetween = (a: string, b: string) => Math.round((toDate(b).getTime() - toDate(a).getTime()) / 86400000);

export function today(now = new Date()) {
  return iso(new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())));
}

/** The n-th weekday (0 = Sunday) of a month; n = -1 for the last one. */
function nthWeekday(year: number, month: number, weekday: number, n: number) {
  if (n > 0) {
    const first = new Date(Date.UTC(year, month, 1)).getUTCDay();
    return Date.UTC(year, month, 1 + ((weekday - first + 7) % 7) + (n - 1) * 7);
  }
  const lastDay = new Date(Date.UTC(year, month + 1, 0));
  const back = (lastDay.getUTCDay() - weekday + 7) % 7;
  return Date.UTC(year, month, lastDay.getUTCDate() - back);
}

/** Moves a fixed-date holiday that lands on a weekend to the observed weekday. */
function observed(t: number) {
  const d = new Date(t);
  if (d.getUTCDay() === 6) return t - 86400000;
  if (d.getUTCDay() === 0) return t + 86400000;
  return t;
}

const holidayCache = new Map<number, Set<string>>();

/** US federal holidays (5 U.S.C. 6103), as observed. */
export function federalHolidays(year: number): Set<string> {
  const hit = holidayCache.get(year);
  if (hit) return hit;
  const days = [
    observed(Date.UTC(year, 0, 1)), // New Year's Day
    nthWeekday(year, 0, 1, 3), // Birthday of Martin Luther King, Jr.
    nthWeekday(year, 1, 1, 3), // Washington's Birthday
    nthWeekday(year, 4, 1, -1), // Memorial Day
    observed(Date.UTC(year, 5, 19)), // Juneteenth
    observed(Date.UTC(year, 6, 4)), // Independence Day
    nthWeekday(year, 8, 1, 1), // Labor Day
    nthWeekday(year, 9, 1, 2), // Columbus Day
    observed(Date.UTC(year, 10, 11)), // Veterans Day
    nthWeekday(year, 10, 4, 4), // Thanksgiving Day
    observed(Date.UTC(year, 11, 25)), // Christmas Day
  ];
  const set = new Set(days.map((t) => iso(new Date(t))));
  // New Year's Day of next year can be observed on Dec 31 of this one.
  if (new Date(Date.UTC(year + 1, 0, 1)).getUTCDay() === 6) set.add(`${year}-12-31`);
  holidayCache.set(year, set);
  return set;
}

export function isWorkingDay(s: string) {
  const d = toDate(s);
  const wd = d.getUTCDay();
  if (wd === 0 || wd === 6) return false;
  return !federalHolidays(d.getUTCFullYear()).has(s);
}

/** Moves n working days back (n > 0) or forward (n < 0) from a date. */
export function workingDaysBefore(s: string, n: number) {
  let d = s;
  let left = Math.abs(n);
  const step = n >= 0 ? -1 : 1;
  while (left > 0) {
    d = addDays(d, step);
    if (isWorkingDay(d)) left--;
  }
  return d;
}

/** Working days from a (exclusive) to b (inclusive). Negative when b is before a. */
export function workingDaysBetween(a: string, b: string) {
  if (a === b) return 0;
  const sign = b > a ? 1 : -1;
  let d = a;
  let n = 0;
  while (d !== b) {
    d = addDays(d, sign);
    if (isWorkingDay(d)) n++;
  }
  return n * sign;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export function fmtDate(s: string, withYear = true) {
  if (!isIsoDate(s)) return "";
  const d = toDate(s);
  return `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}${withYear ? `, ${d.getUTCFullYear()}` : ""}`;
}
