/**
 * Simulated daily prices for the whole S&P 500 from 2021 on.
 *
 * Every stock follows the market, its sector and its own story, with an
 * occasional jump like an earnings surprise. Yearly market drift is set close
 * to the real index's years so the history feels familiar, but the numbers are
 * not real quotes. The same seed gives the same prices on every device.
 */
import { tradingDays } from '@/domain/calendar';
import type { DateStr } from '@/domain/time';
import { SECTORS, STOCKS, getStock, type Sector } from '@/data/universe';

import { gaussian, hashString, mulberry32, seeded } from './random';
import { BENCHMARK_SYMBOL, makeSeries, type DailyBar, type MarketData, type PriceSeries } from './types';

export const SIMULATION_START: DateStr = '2021-01-04';

/** Yearly log-return the market drifts toward, roughly the real index. */
const MARKET_YEAR: Record<number, { drift: number; vol: number }> = {
  2021: { drift: 0.24, vol: 0.008 },
  2022: { drift: -0.21, vol: 0.014 },
  2023: { drift: 0.21, vol: 0.009 },
  2024: { drift: 0.21, vol: 0.008 },
  2025: { drift: 0.15, vol: 0.011 },
  2026: { drift: 0.08, vol: 0.01 },
};
const DEFAULT_YEAR = { drift: 0.08, vol: 0.01 };

/** Daily stock-specific volatility by sector. */
const SECTOR_IDIO_VOL: Record<Sector, number> = {
  'Information Technology': 0.017,
  'Health Care': 0.014,
  Financials: 0.012,
  'Consumer Discretionary': 0.016,
  'Communication Services': 0.015,
  Industrials: 0.012,
  'Consumer Staples': 0.009,
  Energy: 0.016,
  Utilities: 0.009,
  'Real Estate': 0.012,
  Materials: 0.013,
};

const SECTOR_BETA: Record<Sector, number> = {
  'Information Technology': 1.25,
  'Health Care': 0.8,
  Financials: 1.1,
  'Consumer Discretionary': 1.2,
  'Communication Services': 1.1,
  Industrials: 1.0,
  'Consumer Staples': 0.6,
  Energy: 0.9,
  Utilities: 0.55,
  'Real Estate': 0.9,
  Materials: 1.0,
};

const TRADING_DAYS_PER_YEAR = 252;
const SECTOR_VOL = 0.006;
const JUMPS_PER_YEAR = 4;
const JUMP_SIZE = 0.06;
/** The share of a day's move that happens overnight, before the open. */
const OVERNIGHT_SHARE = 0.35;

function yearOf(d: DateStr): number {
  return Number(d.slice(0, 4));
}

function toBars(days: DateStr[], start: number, returns: number[], rngKey: string, asOf: DateStr): DailyBar[] {
  const rng = seeded(`${rngKey}:gaps`);
  const bars: DailyBar[] = [];
  let close = start;
  for (let i = 0; i < days.length && days[i] <= asOf; i++) {
    const r = returns[i];
    const overnight = r * OVERNIGHT_SHARE + gaussian(rng) * 0.002;
    const open = close * Math.exp(overnight);
    close = open * Math.exp(r - overnight);
    bars.push({ d: days[i], o: round2(open), c: round2(close) });
  }
  return bars;
}

/**
 * The market's daily log returns. Each completed year's noise is centred so the
 * year lands on its target, like the real index's year did.
 */
function marketReturns(days: DateStr[]): number[] {
  const rng = seeded('market');
  const noise = days.map((d) => gaussian(rng) * (MARKET_YEAR[yearOf(d)] ?? DEFAULT_YEAR).vol);
  const out = [...noise];
  const byYear = new Map<number, number[]>();
  days.forEach((d, i) => {
    const list = byYear.get(yearOf(d)) ?? [];
    list.push(i);
    byYear.set(yearOf(d), list);
  });
  for (const [year, idx] of byYear) {
    const target = (MARKET_YEAR[year] ?? DEFAULT_YEAR).drift;
    const mean = idx.reduce((s, i) => s + noise[i], 0) / idx.length;
    for (const i of idx) out[i] = noise[i] - mean + target / TRADING_DAYS_PER_YEAR;
  }
  return out;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export class SimulatedMarket implements MarketData {
  readonly source = 'simulated' as const;
  readonly asOf: DateStr;
  readonly id: string;
  private readonly days: DateStr[];
  private readonly market: number[];
  private readonly sector = new Map<Sector, number[]>();
  private readonly cache = new Map<string, PriceSeries>();
  private bench: PriceSeries | undefined;

  constructor(asOf: DateStr) {
    this.asOf = asOf;
    this.id = `simulated:${asOf}`;
    // Generate through the end of the year, then hide the days after asOf, so a
    // day's price never changes as time moves on.
    this.days = tradingDays(SIMULATION_START, `${yearOf(asOf)}-12-31`);
    this.market = marketReturns(this.days);
    for (const s of SECTORS) {
      const rng = seeded(`sector:${s}`);
      const tilts = new Map<number, number>();
      this.sector.set(
        s,
        this.days.map((d) => {
          const y = yearOf(d);
          if (!tilts.has(y)) tilts.set(y, gaussian(seeded(`sector:${s}:${y}`)) * 0.1);
          return tilts.get(y)! / TRADING_DAYS_PER_YEAR + gaussian(rng) * SECTOR_VOL;
        }),
      );
    }
  }

  shares(): undefined {
    return undefined;
  }

  benchmark(): PriceSeries {
    if (!this.bench) {
      this.bench = makeSeries(BENCHMARK_SYMBOL, toBars(this.days, 3700, this.market, 'benchmark', this.asOf));
    }
    return this.bench;
  }

  series(symbol: string): PriceSeries {
    const hit = this.cache.get(symbol);
    if (hit) return hit;
    const stock = getStock(symbol);
    const h = hashString(symbol);
    const traits = mulberry32(h);
    const beta = SECTOR_BETA[stock.sector] * (0.7 + traits() * 0.6);
    const idioVol = SECTOR_IDIO_VOL[stock.sector] * (0.6 + traits() * 0.5);
    const startPrice = 20 + traits() * 380;
    const rng = seeded(`stock:${symbol}`);
    const alphas = new Map<number, number>();
    const sectorReturns = this.sector.get(stock.sector)!;
    const returns = this.days.map((d, i) => {
      const y = yearOf(d);
      if (!alphas.has(y)) alphas.set(y, gaussian(seeded(`alpha:${symbol}:${y}`)) * 0.12);
      const jump = rng() < JUMPS_PER_YEAR / TRADING_DAYS_PER_YEAR ? gaussian(rng) * JUMP_SIZE : 0;
      return (
        beta * this.market[i] +
        sectorReturns[i] +
        alphas.get(y)! / TRADING_DAYS_PER_YEAR -
        (idioVol * idioVol) / 2 +
        gaussian(rng) * idioVol +
        jump
      );
    });
    const series = makeSeries(symbol, toBars(this.days, startPrice, returns, `stock:${symbol}`, this.asOf));
    this.cache.set(symbol, series);
    return series;
  }
}

/** Every symbol, for screens that rank the whole universe. */
export function allSymbols(): string[] {
  return STOCKS.map((s) => s.symbol);
}
