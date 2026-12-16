/**
 * The market calendar and the season's weeks.
 *
 * A season is a calendar year. Week 1 is the first full trading week that starts
 * on or after 1 January; the last week is the last one whose Friday falls in
 * November. December is the redraft period.
 *
 * Lineups lock and the week starts on the Sunday before it at 23:59 Central
 * European time (CET in winter, CEST in summer). It ends when New York closes
 * on the week's last trading day (16:00 ET). Because the game uses S&P 500
 * stocks, prices move only during New York hours inside that window.
 */
import {
  addDays,
  centralEuropeTime,
  DAY_MS,
  dateOf,
  lastWeekday,
  newYorkTime,
  nthWeekday,
  parseDate,
  weekday,
  type DateStr,
} from './time';

/** Closures that no rule predicts, such as national days of mourning. */
const SPECIAL_CLOSURES: DateStr[] = ['2018-12-05', '2025-01-09'];

function easterSunday(year: number): DateStr {
  // Anonymous Gregorian algorithm.
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return dateOf(year, month - 1, day);
}

/** A fixed-date holiday moves to Friday when it falls on Saturday, Monday on Sunday. */
function observed(date: DateStr): DateStr {
  const wd = weekday(date);
  if (wd === 6) return addDays(date, -1);
  if (wd === 0) return addDays(date, 1);
  return date;
}

const holidayCache = new Map<number, Set<DateStr>>();

export function nyseHolidays(year: number): Set<DateStr> {
  const cached = holidayCache.get(year);
  if (cached) return cached;
  const days: DateStr[] = [];
  // New Year's Day: on a Saturday the exchange does not close the Friday before.
  const newYear = dateOf(year, 0, 1);
  if (weekday(newYear) !== 6) days.push(observed(newYear));
  days.push(nthWeekday(year, 0, 1, 3)); // Martin Luther King Jr. Day
  days.push(nthWeekday(year, 1, 1, 3)); // Washington's Birthday
  days.push(addDays(easterSunday(year), -2)); // Good Friday
  days.push(lastWeekday(year, 4, 1)); // Memorial Day
  if (year >= 2022) days.push(observed(dateOf(year, 5, 19))); // Juneteenth
  days.push(observed(dateOf(year, 6, 4))); // Independence Day
  days.push(nthWeekday(year, 8, 1, 1)); // Labor Day
  days.push(nthWeekday(year, 10, 4, 4)); // Thanksgiving
  days.push(observed(dateOf(year, 11, 25))); // Christmas
  for (const d of SPECIAL_CLOSURES) if (d.startsWith(String(year))) days.push(d);
  const set = new Set(days);
  holidayCache.set(year, set);
  return set;
}

export function isTradingDay(date: DateStr): boolean {
  const wd = weekday(date);
  if (wd === 0 || wd === 6) return false;
  return !nyseHolidays(Number(date.slice(0, 4))).has(date);
}

/** Trading days from `from` to `to`, both included. */
export function tradingDays(from: DateStr, to: DateStr): DateStr[] {
  const out: DateStr[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) if (isTradingDay(d)) out.push(d);
  return out;
}

export interface SeasonWeek {
  season: number;
  /** 1-based. */
  week: number;
  monday: DateStr;
  friday: DateStr;
  /** The trading days the week scores, in order. Holidays are left out. */
  days: DateStr[];
  /** Lineups lock and the week starts: the Sunday before at 23:59 Central European time. */
  lockAt: Date;
  /** The week ends: New York close on its last trading day. */
  endAt: Date;
  /** A December week played as a practice of this week's matchups. */
  practice?: boolean;
}

const seasonCache = new Map<number, SeasonWeek[]>();

/** A week from its Monday: locks the Sunday before at 23:59 CET, ends at the New York close. */
function weekFrom(season: number, week: number, monday: DateStr): SeasonWeek {
  const friday = addDays(monday, 4);
  const days = tradingDays(monday, friday);
  return {
    season,
    week,
    monday,
    friday,
    days,
    lockAt: centralEuropeTime(addDays(monday, -1), 23, 59),
    endAt: newYorkTime(days[days.length - 1], 16),
  };
}

export function seasonWeeks(season: number): SeasonWeek[] {
  const cached = seasonCache.get(season);
  if (cached) return cached;
  const jan1 = dateOf(season, 0, 1);
  let monday = addDays(jan1, (8 - weekday(jan1)) % 7);
  const weeks: SeasonWeek[] = [];
  while (addDays(monday, 4) <= dateOf(season, 10, 30)) {
    weeks.push(weekFrom(season, weeks.length + 1, monday));
    monday = addDays(monday, 7);
  }
  seasonCache.set(season, weeks);
  return weeks;
}

export type SeasonPhase =
  /** Between seasons. December is the redraft for `nextSeason`. */
  | { kind: 'offseason'; nextSeason: number; firstLock: Date }
  /** A week has not started yet: lineups for it are open until its lock. */
  | { kind: 'upcoming'; season: number; week: SeasonWeek }
  /** A week is being played. */
  | { kind: 'live'; season: number; week: SeasonWeek };

export function phaseAt(now: Date): SeasonPhase {
  const year = now.getUTCFullYear();
  const weeks = seasonWeeks(year);
  const t = now.getTime();
  if (t < weeks[0].lockAt.getTime()) {
    return { kind: 'offseason', nextSeason: year, firstLock: weeks[0].lockAt };
  }
  const last = weeks[weeks.length - 1];
  if (t >= last.endAt.getTime()) {
    return { kind: 'offseason', nextSeason: year + 1, firstLock: seasonWeeks(year + 1)[0].lockAt };
  }
  for (const week of weeks) {
    if (t < week.lockAt.getTime()) return { kind: 'upcoming', season: year, week };
    if (t < week.endAt.getTime()) return { kind: 'live', season: year, week };
  }
  return { kind: 'offseason', nextSeason: year + 1, firstLock: seasonWeeks(year + 1)[0].lockAt };
}

/**
 * The Monday of the game week `now` falls in: its lock, the Sunday before at
 * 23:59 CET, has passed and the next Sunday's has not.
 */
export function gameWeekMonday(now: Date): DateStr {
  const today = now.toISOString().slice(0, 10);
  let monday = addDays(today, -((weekday(today) + 6) % 7));
  const lockOf = (m: DateStr) => centralEuropeTime(addDays(m, -1), 23, 59).getTime();
  if (now.getTime() < lockOf(monday)) monday = addDays(monday, -7);
  else if (now.getTime() >= lockOf(addDays(monday, 7))) monday = addDays(monday, 7);
  return monday;
}

/**
 * A practice week: a season's week `week` played early, on the December week
 * starting `monday`, so a drafted league can try its first matchups on real
 * prices. It locks and ends like any week.
 */
export function practiceWeek(season: number, week: number, monday: DateStr): SeasonWeek {
  return { ...weekFrom(season, week, monday), practice: true };
}

/** When a practice week stops showing: a week after it locked, when the next one would lock. */
export function practiceUntil(week: SeasonWeek): Date {
  return new Date(week.lockAt.getTime() + 7 * DAY_MS);
}

/** The last trading day whose New York close has happened by `now`. */
export function lastClosedTradingDay(now: Date): DateStr {
  let d = addDays(now.toISOString().slice(0, 10), 1);
  while (!(isTradingDay(d) && newYorkTime(d, 16).getTime() <= now.getTime())) d = addDays(d, -1);
  return d;
}

/** The last trading day whose New York open has happened by `now`: today once trading starts. */
export function lastOpenedTradingDay(now: Date): DateStr {
  let d = addDays(now.toISOString().slice(0, 10), 1);
  while (!(isTradingDay(d) && newYorkTime(d, 9, 30).getTime() <= now.getTime())) d = addDays(d, -1);
  return d;
}

export function isSameDate(a: Date, b: DateStr): boolean {
  return a.getTime() === parseDate(b).getTime();
}
