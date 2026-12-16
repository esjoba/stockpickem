/// <reference types="node" />
/**
 * Writes today's prices while New York trades, so live weeks score during the
 * day and not only after the nightly job. Run every 15 minutes in market hours
 * by the Prices today workflow, against a checkout of the `data` branch.
 *
 * One run asks Alpaca for six snapshot pages (100 symbols each), far inside
 * the free plan's 200 requests a minute.
 *
 *   npx tsx scripts/sync-intraday.ts --data ./data
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { STOCKS } from '../src/data/universe';
import { BENCHMARK_TICKER, PRICE_FILE_VERSION, manifestPath, todayPath, type PriceManifest, type TodayFile } from '../src/data/market/priceFile';
import { isTradingDay } from '../src/domain/calendar';
import { newYorkDate, newYorkTime } from '../src/domain/time';

import { snapshots } from './lib/alpaca';

const BATCH = 100;

function arg(name: string, fallback: string): string {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
}

function round(n: number): number {
  return Math.round(n * 100) / 100;
}

async function main() {
  const dir = arg('data', 'data');
  const now = new Date();
  const day = newYorkDate(now);
  // From the open until half an hour after the close, to catch the closing trades.
  if (!isTradingDay(day) || now < newYorkTime(day, 9, 30) || now > newYorkTime(day, 16, 30)) {
    console.log(`New York is not trading (${now.toISOString()}); nothing to do.`);
    return;
  }
  const manifestFile = join(dir, manifestPath());
  if (existsSync(manifestFile)) {
    const manifest = JSON.parse(readFileSync(manifestFile, 'utf8')) as PriceManifest;
    if (manifest.asOf >= day) {
      console.log(`The year file already has ${day}; nothing to do.`);
      return;
    }
  }

  const symbols = [...STOCKS.map((s) => s.symbol), BENCHMARK_TICKER];
  const bars: TodayFile['bars'] = {};
  for (let i = 0; i < symbols.length; i += BATCH) {
    const snaps = await snapshots(symbols.slice(i, i + BATCH));
    for (const [symbol, snap] of Object.entries(snaps)) {
      const bar = snap.dailyBar;
      // Only today's bar: before a stock's first trade the snapshot still holds yesterday's.
      if (!bar || newYorkDate(new Date(new Date(bar.t).getTime() + 12 * 3_600_000)) !== day || !(bar.o > 0)) continue;
      const trade = snap.latestTrade;
      const latest = trade && trade.p > 0 && newYorkDate(new Date(trade.t)) === day ? trade.p : bar.c;
      if (latest > 0) bars[symbol] = [round(bar.o), round(latest)];
    }
  }
  if (!bars[BENCHMARK_TICKER]) throw new Error('No benchmark price today; refusing to publish.');

  const file: TodayFile = { version: PRICE_FILE_VERSION, day, updatedAt: now.toISOString(), bars };
  writeFileSync(join(dir, todayPath()), JSON.stringify(file));
  const without = symbols.filter((s) => !bars[s]);
  console.log(`Wrote ${Object.keys(bars).length} prices for ${day}. None yet for ${without.length}: ${without.slice(0, 20).join(', ')}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
