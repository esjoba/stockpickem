/**
 * Statistics for a stock's research page: calendar-year history, weekly
 * behaviour in each season, and grades against the rest of the universe.
 */
import type { MarketData, PriceSeries } from '@/data/market/types';

import { isTradingDay, seasonWeeks } from './calendar';
import { periodReturn } from './scoring';
import { addDays, type DateStr } from './time';

export interface SeasonStats {
  year: number;
  /** Calendar-year price return. */
  ret: number;
  benchRet: number;
  /** Weekly numbers use the game's scored weeks. */
  weeks: number;
  avgWeek: number;
  bestWeek: number;
  worstWeek: number;
  /** Weeks the stock beat the S&P 500. */
  weeksBeatIndex: number;
  /** True while the year is still running. */
  partial: boolean;
}

function yearReturn(series: PriceSeries, year: number): number | null {
  let start: number | undefined;
  let end: number | undefined;
  for (const b of series.bars) {
    const y = Number(b.d.slice(0, 4));
    if (y < year) start = b.c;
    else if (y === year) {
      if (start === undefined) start = b.o;
      end = b.c;
    } else break;
  }
  if (start === undefined || end === undefined) return null;
  return end / start - 1;
}

export function weeklyReturns(series: PriceSeries, year: number): Array<{ week: number; ret: number }> {
  const out: Array<{ week: number; ret: number }> = [];
  for (const w of seasonWeeks(year)) {
    const r = periodReturn(series, w.days);
    if (r && r.daysCounted === w.days.length) out.push({ week: w.week, ret: r.ret });
  }
  return out;
}

export function seasonStats(market: MarketData, symbol: string, year: number): SeasonStats | null {
  const series = market.series(symbol);
  const bench = market.benchmark();
  const ret = yearReturn(series, year);
  const benchRet = yearReturn(bench, year);
  if (ret === null || benchRet === null) return null;
  const weeks = weeklyReturns(series, year);
  const benchWeeks = new Map(weeklyReturns(bench, year).map((w) => [w.week, w.ret]));
  const rets = weeks.map((w) => w.ret);
  return {
    year,
    ret,
    benchRet,
    weeks: weeks.length,
    avgWeek: rets.length ? rets.reduce((a, b) => a + b, 0) / rets.length : 0,
    bestWeek: rets.length ? Math.max(...rets) : 0,
    worstWeek: rets.length ? Math.min(...rets) : 0,
    weeksBeatIndex: weeks.filter((w) => w.ret > (benchWeeks.get(w.week) ?? Infinity)).length,
    partial: market.asOf < lastTradingDayOfYear(year),
  };
}

function lastTradingDayOfYear(year: number): DateStr {
  let d = `${year}-12-31`;
  while (!isTradingDay(d)) d = addDays(d, -1);
  return d;
}

/** Every year with prices, newest first. */
export function seasonHistory(market: MarketData, symbol: string): SeasonStats[] {
  const first = Number(market.series(symbol).bars[0]?.d.slice(0, 4) ?? market.asOf.slice(0, 4));
  const last = Number(market.asOf.slice(0, 4));
  const out: SeasonStats[] = [];
  for (let y = last; y >= first; y--) {
    const s = seasonStats(market, symbol, y);
    if (s) out.push(s);
  }
  return out;
}

/** Return between two dates (close to close), for chart ranges. */
export function returnSince(series: PriceSeries, from: DateStr): number | null {
  const bars = series.bars;
  if (bars.length === 0) return null;
  let base = bars[0].o;
  for (const b of bars) {
    if (b.d >= from) break;
    base = b.c;
  }
  return bars[bars.length - 1].c / base - 1;
}

export function maxDrawdown(closes: readonly number[]): number {
  let peak = -Infinity;
  let worst = 0;
  for (const c of closes) {
    peak = Math.max(peak, c);
    worst = Math.min(worst, c / peak - 1);
  }
  return worst;
}

export function stdev(xs: readonly number[]): number {
  if (xs.length < 2) return 0;
  const m = xs.reduce((a, b) => a + b, 0) / xs.length;
  return Math.sqrt(xs.reduce((s, x) => s + (x - m) ** 2, 0) / (xs.length - 1));
}
