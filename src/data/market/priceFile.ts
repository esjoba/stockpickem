/**
 * The price files the nightly job publishes and the app downloads.
 *
 * One file per calendar year holds every stock's daily open and close,
 * aligned to that year's trading days, plus a small manifest listing the
 * years. Prices are adjusted for splits and spin-offs, not dividends: a
 * week's score is a price return, like the returns most stock pages show.
 */
import type { DateStr } from '@/domain/time';

/** The S&P 500 itself, through the SPY fund that tracks it. */
export const BENCHMARK_TICKER = 'SPY';

export const PRICE_FILE_VERSION = 1;

export interface PriceManifest {
  version: number;
  source: 'alpaca';
  /** The last trading day in the files. */
  asOf: DateStr;
  years: number[];
  /** When the job wrote the files, as an ISO time. */
  updatedAt: string;
  symbols: number;
}

export interface PriceYearFile {
  version: number;
  year: number;
  /** The year's trading days in the file, oldest first. */
  days: DateStr[];
  /**
   * Each symbol's [open, close] per day, aligned to `days`. Null where the
   * stock has no bar, such as before it listed.
   */
  bars: Record<string, Array<[number, number] | null>>;
}

export function manifestPath(): string {
  return 'prices/manifest.json';
}

export function yearPath(year: number): string {
  return `prices/${year}.json`;
}

/**
 * Shares outstanding per symbol, from SEC filings, for market value. Written
 * beside the prices when the SEC answers; the app does without it otherwise.
 */
export interface SharesFile {
  /** When the counts were fetched, as an ISO time. */
  updatedAt: string;
  shares: Record<string, number>;
}

export function sharesPath(): string {
  return 'prices/shares.json';
}

/**
 * Today's prices while New York trades, written every 15 minutes by the
 * intraday job: each stock's open and its latest trade as the close so far.
 * The nightly job replaces it with the day's official bar in the year file.
 */
export interface TodayFile {
  version: number;
  /** The New York trading day. */
  day: DateStr;
  /** When the prices were fetched, as an ISO time. */
  updatedAt: string;
  /** Each symbol's [open, latest]. */
  bars: Record<string, [number, number]>;
}

export function todayPath(): string {
  return 'prices/today.json';
}
