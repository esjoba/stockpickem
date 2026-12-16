import type { DateStr } from '@/domain/time';

/** One trading day. Prices are adjusted for splits. */
export interface DailyBar {
  d: DateStr;
  o: number;
  c: number;
}

export interface PriceSeries {
  symbol: string;
  bars: DailyBar[];
  /** Position of each date in `bars`. */
  index: Map<DateStr, number>;
}

/**
 * Where prices come from. Screens and the game engine only see this, so the
 * simulated source can be swapped for real data (Alpaca) without other changes.
 */
export interface MarketData {
  source: 'simulated' | 'alpaca';
  /** Identifies this exact data, for caches: source, version and last day. */
  id: string;
  /** The last trading day included. Nothing after it is visible. */
  asOf: DateStr;
  series(symbol: string): PriceSeries;
  /** The S&P 500 itself, for comparison. */
  benchmark(): PriceSeries;
  /** Shares outstanding, for market value. Undefined where unknown, and for simulated prices. */
  shares(symbol: string): number | undefined;
}

export function makeSeries(symbol: string, bars: DailyBar[]): PriceSeries {
  return { symbol, bars, index: new Map(bars.map((b, i) => [b.d, i])) };
}

export const BENCHMARK_SYMBOL = 'S&P 500';
