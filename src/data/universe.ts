/**
 * The game's universe: S&P 500 constituents and their GICS sectors.
 * Regenerate the JSON with `npm run data:universe`.
 */
import raw from './universe.json';

export const SECTORS = [
  'Information Technology',
  'Health Care',
  'Financials',
  'Consumer Discretionary',
  'Communication Services',
  'Industrials',
  'Consumer Staples',
  'Energy',
  'Utilities',
  'Real Estate',
  'Materials',
] as const;

export type Sector = (typeof SECTORS)[number];

export interface Stock {
  symbol: string;
  name: string;
  sector: Sector;
  subIndustry: string;
  headquarters: string;
  addedToIndex: string;
  founded: string;
}

function isSector(s: string): s is Sector {
  return (SECTORS as readonly string[]).includes(s);
}

export const STOCKS: Stock[] = (raw as Array<Omit<Stock, 'sector'> & { sector: string }>).map((s) => {
  if (!isSector(s.sector)) throw new Error(`Unknown sector ${s.sector} for ${s.symbol}`);
  return { ...s, sector: s.sector };
});

const bySymbol = new Map(STOCKS.map((s) => [s.symbol, s]));

export function getStock(symbol: string): Stock {
  const s = bySymbol.get(symbol);
  if (!s) throw new Error(`Unknown symbol ${symbol}`);
  return s;
}

export function findStock(symbol: string): Stock | undefined {
  return bySymbol.get(symbol);
}

/** Short labels, like positions in fantasy football. */
export const SECTOR_SHORT: Record<Sector, string> = {
  'Information Technology': 'TECH',
  'Health Care': 'HLTH',
  Financials: 'FIN',
  'Consumer Discretionary': 'DISC',
  'Communication Services': 'COMM',
  Industrials: 'INDU',
  'Consumer Staples': 'STPL',
  Energy: 'ENGY',
  Utilities: 'UTIL',
  'Real Estate': 'REAL',
  Materials: 'MATL',
};
