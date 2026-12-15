/**
 * A small client for Alpaca's historical stock bars.
 *
 * Keys come from ALPACA_KEY_ID and ALPACA_SECRET_KEY when set (as in GitHub
 * Actions). When they are not set no auth headers are sent, for environments
 * whose network proxy adds them.
 */
const BASE = 'https://data.alpaca.markets/v2/stocks/bars';
const PAGE_LIMIT = 10_000;
const MAX_RETRIES = 5;

export interface AlpacaBar {
  /** Bar start time, ISO. Daily bars start at midnight New York time. */
  t: string;
  o: number;
  h: number;
  l: number;
  c: number;
  v: number;
}

interface BarsResponse {
  bars: Record<string, AlpacaBar[]> | null;
  next_page_token: string | null;
}

function headers(): Record<string, string> {
  const id = process.env.ALPACA_KEY_ID;
  const secret = process.env.ALPACA_SECRET_KEY;
  return id && secret ? { 'APCA-API-KEY-ID': id, 'APCA-API-SECRET-KEY': secret } : {};
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function getPage(url: string): Promise<BarsResponse> {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(url, { headers: headers() });
    if (res.ok) return (await res.json()) as BarsResponse;
    const retryable = res.status === 429 || res.status >= 500;
    if (!retryable || attempt >= MAX_RETRIES) {
      throw new Error(`Alpaca ${res.status}: ${(await res.text()).slice(0, 300)}`);
    }
    const wait = Number(res.headers.get('retry-after')) * 1000 || 2 ** attempt * 1000;
    await sleep(wait);
  }
}

/**
 * Daily bars for many symbols between two dates, adjusted for splits and
 * spin-offs, from the
 * consolidated (SIP) feed. Follows pagination until done.
 */
export type Adjustment = 'split' | 'split,spin-off';

export async function dailyBars(
  symbols: readonly string[],
  start: string,
  end: string,
  adjustment: Adjustment,
): Promise<Map<string, AlpacaBar[]>> {
  const out = new Map<string, AlpacaBar[]>();
  let token: string | null = null;
  do {
    const params = new URLSearchParams({
      symbols: symbols.join(','),
      timeframe: '1Day',
      start,
      end,
      adjustment,
      feed: 'sip',
      limit: String(PAGE_LIMIT),
      sort: 'asc',
    });
    if (token) params.set('page_token', token);
    const page = await getPage(`${BASE}?${params}`);
    for (const [symbol, bars] of Object.entries(page.bars ?? {})) {
      const list = out.get(symbol) ?? [];
      list.push(...bars);
      out.set(symbol, list);
    }
    token = page.next_page_token;
  } while (token);

  // Alpaca can leave a symbol out of a many-symbol request (DOW, for one)
  // while returning it when asked alone. Ask again for any that are missing.
  if (symbols.length > 1) {
    for (const s of symbols) {
      if (out.has(s)) continue;
      const single = await dailyBars([s], start, end, adjustment);
      const bars = single.get(s);
      if (bars?.length) out.set(s, bars);
    }
  }
  return out;
}
