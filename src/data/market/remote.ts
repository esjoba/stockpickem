/**
 * Real prices: the yearly files published by the nightly job, loaded into a
 * MarketData the rest of the app uses exactly like the simulated one.
 *
 * The three most recent years load at start, which is all the game itself
 * needs. Older years load when a stock page asks for its full history.
 */
import type { DateStr } from '@/domain/time';

import { BENCHMARK_TICKER, PRICE_FILE_VERSION, manifestPath, sharesPath, yearPath, type PriceManifest, type PriceYearFile, type SharesFile } from './priceFile';
import { BENCHMARK_SYMBOL, makeSeries, type DailyBar, type MarketData, type PriceSeries } from './types';

/**
 * Where the nightly job publishes: the `data` branch of the public repository.
 * EXPO_PUBLIC_PRICE_BASE_URL points the app elsewhere, such as files built locally.
 */
export const PRICE_BASE_URL = process.env.EXPO_PUBLIC_PRICE_BASE_URL ?? 'https://raw.githubusercontent.com/esjoba/stockpickem/data';

export class RemoteMarket implements MarketData {
  readonly source = 'alpaca' as const;
  readonly asOf: DateStr;
  readonly id: string;
  private readonly cache = new Map<string, PriceSeries>();

  constructor(
    private readonly files: readonly PriceYearFile[],
    asOf: DateStr,
    version: string,
    private readonly shareCounts: Readonly<Record<string, number>> = {},
  ) {
    this.asOf = asOf;
    this.id = `alpaca:${version}:${files.map((f) => f.year).join(',')}:${asOf}`;
  }

  /** The same data, seen from an earlier day: nothing after `asOf` is visible. */
  clip(asOf: DateStr, version: string): RemoteMarket {
    return new RemoteMarket(this.files, asOf < this.asOf ? asOf : this.asOf, version, this.shareCounts);
  }

  private build(ticker: string, label: string): PriceSeries {
    const bars: DailyBar[] = [];
    for (const f of this.files) {
      const row = f.bars[ticker];
      if (!row) continue;
      for (let i = 0; i < f.days.length; i++) {
        const d = f.days[i];
        if (d > this.asOf) break;
        const b = row[i];
        if (b) bars.push({ d, o: b[0], c: b[1] });
      }
    }
    return makeSeries(label, bars);
  }

  series(symbol: string): PriceSeries {
    let s = this.cache.get(symbol);
    if (!s) {
      s = this.build(symbol, symbol);
      this.cache.set(symbol, s);
    }
    return s;
  }

  shares(symbol: string): number | undefined {
    return this.shareCounts[symbol];
  }

  benchmark(): PriceSeries {
    let s = this.cache.get(BENCHMARK_SYMBOL);
    if (!s) {
      s = this.build(BENCHMARK_TICKER, BENCHMARK_SYMBOL);
      this.cache.set(BENCHMARK_SYMBOL, s);
    }
    return s;
  }
}

async function getJson<T>(path: string): Promise<T> {
  const res = await fetch(`${PRICE_BASE_URL}/${path}`);
  if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`);
  return (await res.json()) as T;
}

export async function fetchManifest(): Promise<PriceManifest> {
  const m = await getJson<PriceManifest>(manifestPath());
  if (m.version !== PRICE_FILE_VERSION) throw new Error(`Price files are version ${m.version}; app reads ${PRICE_FILE_VERSION}`);
  return m;
}

export async function fetchYear(year: number): Promise<PriceYearFile> {
  return getJson<PriceYearFile>(yearPath(year));
}

/** Share counts, or none when the file is missing or unreadable: they only add market value. */
export async function fetchShares(): Promise<Record<string, number>> {
  try {
    return (await getJson<SharesFile>(sharesPath())).shares ?? {};
  } catch {
    return {};
  }
}
