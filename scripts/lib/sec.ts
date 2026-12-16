/**
 * Shares outstanding for every listed US company, from SEC EDGAR's XBRL
 * "frames": one request per quarter returns that quarter's figure for every
 * filer. Multiplied by a day's close it gives the company's market value.
 *
 * The SEC asks automated clients to identify themselves. Set SEC_USER_AGENT
 * to a name and contact address, for example "Stock Pickem admin@example.com".
 */
const TICKERS = 'https://www.sec.gov/files/company_tickers.json';
const FRAMES = 'https://data.sec.gov/api/xbrl/frames';

/** Quarters to look back for a company's latest figure. */
const QUARTERS = 6;

/**
 * Companies that report shares in another class's units. Berkshire reports
 * in Class A equivalents; one A share is 1,500 B shares.
 */
const UNITS: Record<string, number> = { 'BRK.B': 1500 };

interface Frame {
  data: Array<{ cik: number; end: string; val: number }>;
}

function userAgent(): string {
  return process.env.SEC_USER_AGENT || 'Stock Pickem data job';
}

async function getJson<T>(url: string): Promise<T | null> {
  const res = await fetch(url, { headers: { 'User-Agent': userAgent(), Accept: 'application/json' } });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return (await res.json()) as T;
}

/** The last `n` calendar quarters that have ended before `asOf`, newest first, as CY2026Q3. */
function quartersBefore(asOf: string, n: number): string[] {
  let year = Number(asOf.slice(0, 4));
  let q = Math.floor((Number(asOf.slice(5, 7)) - 1) / 3); // the current, unfinished quarter is q + 1
  const out: string[] = [];
  while (out.length < n) {
    if (q === 0) {
      year--;
      q = 4;
    }
    out.push(`CY${year}Q${q}`);
    q--;
  }
  return out;
}

/**
 * Shares outstanding by ticker, for the tickers asked for. Tickers the SEC
 * has no figure for are left out.
 */
export async function sharesOutstanding(symbols: readonly string[], asOf: string): Promise<Record<string, number>> {
  const tickers = await getJson<Record<string, { cik_str: number; ticker: string }>>(TICKERS);
  if (!tickers) throw new Error('No SEC ticker list');
  // The SEC writes class shares with a dash (BRK-B), the index with a dot (BRK.B).
  const cikOf = new Map(Object.values(tickers).map((t) => [t.ticker.replace(/-/g, '.'), t.cik_str]));

  // Newest figure per company: the cover-page count, then, for companies with
  // several share classes (reported per class, which frames leave out), the
  // diluted average for the quarter, which counts every class.
  const byCik = new Map<number, number>();
  const sources = [
    (q: string) => `${FRAMES}/dei/EntityCommonStockSharesOutstanding/shares/${q}I.json`,
    (q: string) => `${FRAMES}/us-gaap/WeightedAverageNumberOfDilutedSharesOutstanding/shares/${q}.json`,
  ];
  for (const url of sources) {
    for (const q of quartersBefore(asOf, QUARTERS)) {
      const frame = await getJson<Frame>(url(q));
      for (const f of frame?.data ?? []) {
        if (!byCik.has(f.cik) && f.val > 0) byCik.set(f.cik, f.val);
      }
    }
  }

  const out: Record<string, number> = {};
  for (const s of symbols) {
    const cik = cikOf.get(s);
    const shares = cik === undefined ? undefined : byCik.get(cik);
    if (shares) out[s] = Math.round(shares * (UNITS[s] ?? 1));
  }
  return out;
}
