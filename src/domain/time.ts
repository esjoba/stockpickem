/**
 * Dates and time zones, without a date library.
 *
 * Trading days are plain `YYYY-MM-DD` strings. Moments in time are `Date`s in UTC.
 * The two zones the game cares about follow fixed rules computed here: New
 * York's US daylight saving time and Central Europe's EU summer time.
 */

export type DateStr = string;

export const DAY_MS = 86_400_000;

export function toDateStr(d: Date): DateStr {
  return d.toISOString().slice(0, 10);
}

export function parseDate(s: DateStr): Date {
  return new Date(`${s}T00:00:00Z`);
}

export function addDays(s: DateStr, n: number): DateStr {
  return toDateStr(new Date(parseDate(s).getTime() + n * DAY_MS));
}

/** 0 is Sunday, 1 is Monday, through 6 for Saturday. */
export function weekday(s: DateStr): number {
  return parseDate(s).getUTCDay();
}

export function dateOf(year: number, month0: number, day: number): DateStr {
  return toDateStr(new Date(Date.UTC(year, month0, day)));
}

/** The nth (1-based) given weekday of a month, such as the third Monday. */
export function nthWeekday(year: number, month0: number, wd: number, n: number): DateStr {
  const first = new Date(Date.UTC(year, month0, 1)).getUTCDay();
  const day = 1 + ((wd - first + 7) % 7) + (n - 1) * 7;
  return dateOf(year, month0, day);
}

export function lastWeekday(year: number, month0: number, wd: number): DateStr {
  const lastDay = new Date(Date.UTC(year, month0 + 1, 0));
  const diff = (lastDay.getUTCDay() - wd + 7) % 7;
  return dateOf(year, month0, lastDay.getUTCDate() - diff);
}

/** UTC offset of New York, in hours, at a moment: -4 in summer, -5 in winter. */
export function newYorkOffsetHours(at: Date): number {
  const y = at.getUTCFullYear();
  // Daylight time runs from 02:00 local on the second Sunday of March
  // to 02:00 local on the first Sunday of November.
  const start = parseDate(nthWeekday(y, 2, 0, 2)).getTime() + 7 * 3_600_000;
  const end = parseDate(nthWeekday(y, 10, 0, 1)).getTime() + 6 * 3_600_000;
  const t = at.getTime();
  return t >= start && t < end ? -4 : -5;
}

/** The UTC moment of a wall-clock time in New York. */
export function newYorkTime(date: DateStr, hour: number, minute = 0): Date {
  const base = parseDate(date).getTime();
  const guess = new Date(base + (hour + 5) * 3_600_000 + minute * 60_000);
  const offset = newYorkOffsetHours(guess);
  return new Date(base + (hour - offset) * 3_600_000 + minute * 60_000);
}

/** UTC offset of Central Europe (CET/CEST), in hours, at a moment: 2 in summer, 1 in winter. */
export function centralEuropeOffsetHours(at: Date): number {
  const y = at.getUTCFullYear();
  // Summer time runs from 01:00 UTC on the last Sunday of March
  // to 01:00 UTC on the last Sunday of October.
  const start = parseDate(lastWeekday(y, 2, 0)).getTime() + 3_600_000;
  const end = parseDate(lastWeekday(y, 9, 0)).getTime() + 3_600_000;
  const t = at.getTime();
  return t >= start && t < end ? 2 : 1;
}

/** The UTC moment of a wall-clock time in Central Europe. */
export function centralEuropeTime(date: DateStr, hour: number, minute = 0): Date {
  const base = parseDate(date).getTime();
  const guess = new Date(base + (hour - 1) * 3_600_000 + minute * 60_000);
  const offset = centralEuropeOffsetHours(guess);
  return new Date(base + (hour - offset) * 3_600_000 + minute * 60_000);
}

/** The calendar date in New York at a moment. */
export function newYorkDate(at: Date): DateStr {
  return toDateStr(new Date(at.getTime() + newYorkOffsetHours(at) * 3_600_000));
}
