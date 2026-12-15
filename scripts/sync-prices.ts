/// <reference types="node" />
/**
 * Downloads daily prices for the S&P 500 from Alpaca and writes the yearly
 * price files and manifest the app reads.
 *
 * It rebuilds every year each run. That takes a little over a hundred
 * requests, well inside the free plan's 200 a minute, and it means a stock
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
  yearPath,
  type PriceManifest,
  type PriceYearFile,
} from '../src/data/market/priceFile';
import { lastClosedTradingDay, tradingDays } from '../src/domain/calendar';
import { newYorkDate } from '../src/domain/time';

import { dailyBars } from './lib/alpaca';

const BATCH = 100;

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
    const bars = await dailyBars(batch, `${fromYear}-01-01`, asOf);
    for (const [symbol, list] of bars) {
      const byDay = new Map<string, [number, number]>();
      for (const b of list) {
        const d = newYorkDate(new Date(new Date(b.t).getTime() + 12 * 3_600_000));
        if (d <= asOf) byDay.set(d, [round(b.o), round(b.c)]);
      }
      prices.set(symbol, byDay);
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
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
