/// <reference types="node" />
/**
 * Downloads daily prices for the S&P 500 from Alpaca and writes the yearly
 * price files and manifest the app reads. Prices are adjusted for splits and
 * spin-offs, not dividends.
 *
 * It rebuilds every year each run, in two adjustments. That takes a few
 * hundred requests, inside the free plan's 200 a minute with retries, and it means a stock
 * split is applied to the whole history the same night.
 *
 *   npx tsx scripts/sync-prices.ts --out ./out --from 2016
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { STOCKS } from '../src/data/universe';
import {
  BENCHMARK_TICKER,
  PRICE_FILE_VERSION,
  manifestPath,
  sharesPath,
  yearPath,
  type PriceManifest,
  type PriceYearFile,
  type SharesFile,
} from '../src/data/market/priceFile';
import { lastClosedTradingDay, tradingDays } from '../src/domain/calendar';
import { newYorkDate } from '../src/domain/time';

import { dailyBars } from './lib/alpaca';
import { sharesOutstanding } from './lib/sec';

const BATCH = 100;

/**
 * An overnight move this large is not a market move but a different company
 * behind a reused ticker (SN before SharkNinja listed, for example). History
 * before it is dropped.
 */
const REUSED_TICKER_JUMP = 5;
/** So is a long silence: DOW was Dow Chemical until 2017, then Dow Inc. from 2019. */
const REUSED_TICKER_GAP_DAYS = 31;
/**
 * Alpaca fills such a silence with copies of the last price (DOW sat at 66.65
 * for 19 months), so a long run of unchanged days counts as one too.
 */
const FROZEN_RUN_DAYS = 20;

function dropReusedHistory(symbol: string, byDay: Map<string, [number, number]>): Map<string, [number, number]> {
  const days = [...byDay.keys()].sort();
  let cut = 0;
  let frozen = 0;
  for (let i = 1; i < days.length; i++) {
    const [open, close] = byDay.get(days[i])!;
    const prevClose = byDay.get(days[i - 1])![1];
    const r = open / prevClose;
    const gap = (Date.parse(days[i]) - Date.parse(days[i - 1])) / 86_400_000;
    if (r > REUSED_TICKER_JUMP || r < 1 / REUSED_TICKER_JUMP || gap > REUSED_TICKER_GAP_DAYS) cut = i;
    if (open === prevClose && close === prevClose) {
      frozen++;
    } else {
      if (frozen >= FROZEN_RUN_DAYS) cut = i;
      frozen = 0;
    }
  }
  if (cut === 0) return byDay;
  console.warn(`${symbol}: dropped history before ${days[cut]}, which looks like another company`);
  return new Map(days.slice(cut).map((d) => [d, byDay.get(d)!]));
}

function arg(name: string, fallback: string): string {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
}

function round(n: number): number {
  return Math.round(n * 100) / 100;
}

async function main() {
  const out = arg('out', 'out');
  const fromYear = Number(arg('from', '2016'));
  const asOf = arg('to', lastClosedTradingDay(new Date()));
  const symbols = [...STOCKS.map((s) => s.symbol), BENCHMARK_TICKER];

  // Prices per symbol by New York date: [open, close].
  const prices = new Map<string, Map<string, [number, number]>>();
  for (let i = 0; i < symbols.length; i += BATCH) {
    const batch = symbols.slice(i, i + BATCH);
    // Spin-off adjustment keeps a spin-off from looking like a crash, but
    // Alpaca's factors are sometimes wrong (IP in December 2026 went
    // negative). Fetch both and fall back to split-only when that happens.
    const [withSpinOffs, splitOnly] = await Promise.all([
      dailyBars(batch, `${fromYear}-01-01`, asOf, 'split,spin-off'),
      dailyBars(batch, `${fromYear}-01-01`, asOf, 'split'),
    ]);
    for (const symbol of batch) {
      let list = withSpinOffs.get(symbol);
      if (list && list.some((b) => !(b.o > 0 && b.c > 0))) {
        console.warn(`${symbol}: spin-off adjusted prices are not all positive; using split-adjusted only`);
        list = splitOnly.get(symbol);
      }
      if (!list?.length) continue;
      const byDay = new Map<string, [number, number]>();
      for (const b of list) {
        const d = newYorkDate(new Date(new Date(b.t).getTime() + 12 * 3_600_000));
        if (d <= asOf && b.o > 0 && b.c > 0) byDay.set(d, [round(b.o), round(b.c)]);
      }
      prices.set(symbol, dropReusedHistory(symbol, byDay));
    }
    console.log(`Fetched ${Math.min(i + BATCH, symbols.length)} of ${symbols.length} symbols`);
  }

  const missing = symbols.filter((s) => !prices.get(s)?.size);
  if (missing.includes(BENCHMARK_TICKER)) throw new Error('No benchmark prices; refusing to publish.');
  if (missing.length > symbols.length * 0.05) throw new Error(`Too many symbols without prices: ${missing.length}`);

  mkdirSync(join(out, 'prices'), { recursive: true });
  const years: number[] = [];
  const endYear = Number(asOf.slice(0, 4));
  for (let year = fromYear; year <= endYear; year++) {
    const calendar = tradingDays(`${year}-01-01`, year === endYear ? asOf : `${year}-12-31`);
    // Keep only days the market actually traded, so a calendar mistake cannot add an empty day.
    const days = calendar.filter((d) => prices.get(BENCHMARK_TICKER)!.has(d));
    const extra = [...prices.get(BENCHMARK_TICKER)!.keys()].filter((d) => d.startsWith(`${year}-`) && !calendar.includes(d));
    if (extra.length) console.warn(`Trading days missing from our calendar in ${year}: ${extra.join(', ')}`);
    const bars: PriceYearFile['bars'] = {};
    for (const s of symbols) {
      const byDay = prices.get(s);
      if (!byDay) continue;
      const row = days.map((d) => byDay.get(d) ?? null);
      if (row.some((x) => x !== null)) bars[s] = row;
    }
    const file: PriceYearFile = { version: PRICE_FILE_VERSION, year, days, bars };
    writeFileSync(join(out, yearPath(year)), JSON.stringify(file));
    years.push(year);
  }

  const manifest: PriceManifest = {
    version: PRICE_FILE_VERSION,
    source: 'alpaca',
    asOf,
    years,
    updatedAt: new Date().toISOString(),
    symbols: symbols.length - missing.length,
  };
  writeFileSync(join(out, manifestPath()), JSON.stringify(manifest, null, 2));
  console.log(`Wrote ${years.length} years through ${asOf}. No prices for: ${missing.join(', ') || 'none'}`);

  // Market value needs share counts. They are extra, so a failure here only warns.
  try {
    const shares = await sharesOutstanding(STOCKS.map((s) => s.symbol), asOf);
    const file: SharesFile = { updatedAt: new Date().toISOString(), shares };
    writeFileSync(join(out, sharesPath()), JSON.stringify(file));
    const without = STOCKS.filter((s) => !shares[s.symbol]).map((s) => s.symbol);
    console.log(`Wrote shares for ${Object.keys(shares).length} stocks. None for: ${without.join(', ') || 'none'}`);
  } catch (e) {
    console.warn(`No share counts this run: ${e instanceof Error ? e.message : e}`);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
