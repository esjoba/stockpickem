/**
 * A small client for Alpaca's historical stock bars.
 *
 * Keys come from ALPACA_KEY_ID and ALPACA_SECRET_KEY when set (as in GitHub
 * Actions). When they are not set no auth headers are sent, for environments
 * whose network proxy adds them.
 */
const BASE = 'https://data.alpaca.markets/v2/stocks/bars';
const SNAPSHOTS = 'https://data.alpaca.markets/v2/stocks/snapshots';
const PAGE_LIMIT = 10_000;
/** The free plan only serves consolidated (SIP) data older than 15 minutes. */
const SIP_DELAY_MS = 16 * 60_000;
const MAX_RETRIES = 5;

/**
 * Alpaca's free plan allows 200 requests a minute per account. Every request
 * here waits for a slot in a rolling minute, with room to spare for the other
 * job if both run in the same minute.
 */
export const REQUESTS_PER_MINUTE = 150;
const sent: number[] = [];

async function slot(): Promise<void> {
  for (;;) {
    const now = Date.now();
    while (sent.length && now - sent[0] >= 60_000) sent.shift();
    if (sent.length < REQUESTS_PER_MINUTE) {
      sent.push(now);
      return;
    }
    await sleep(60_000 - (now - sent[0]) + 50);
  }
}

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

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

async function getJson<T>(url: string): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    await slot();
    const res = await fetch(url, { headers: headers() });
    if (res.ok) return (await res.json()) as T;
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

/**
 * Alpaca reads a bare end date as the end of that day, which is in the future
 * until midnight in New York, and the free plan refuses any SIP request that
 * reaches into the last 15 minutes. So the end is sent as a time: the end of
 * that date, or 16 minutes ago if that is earlier. A daily bar starts at
 * midnight New York time, so the end date's bar is still included.
 */
export function sipEnd(end: string, now = Date.now()): string {
  const endOfDay = Date.parse(`${end}T23:59:59Z`);
  return new Date(Math.min(endOfDay, now - SIP_DELAY_MS)).toISOString();
}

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
      end: sipEnd(end),
      adjustment,
      feed: 'sip',
      limit: String(PAGE_LIMIT),
      sort: 'asc',
    });
    if (token) params.set('page_token', token);
    const page = await getJson<BarsResponse>(`${BASE}?${params}`);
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

export interface AlpacaSnapshot {
  latestTrade?: { t: string; p: number } | null;
  dailyBar?: AlpacaBar | null;
}

/**
 * The latest trade and today's bar for many symbols, from the IEX feed, which
 * the free plan has in real time (the consolidated feed is 15 minutes late).
 * Prices are as traded, not adjusted.
 */
export async function snapshots(symbols: readonly string[]): Promise<Record<string, AlpacaSnapshot>> {
  const params = new URLSearchParams({ symbols: symbols.join(','), feed: 'iex' });
  const body = await getJson<Record<string, AlpacaSnapshot | null> & { snapshots?: Record<string, AlpacaSnapshot | null> }>(`${SNAPSHOTS}?${params}`);
  const all = body.snapshots ?? body;
  const out: Record<string, AlpacaSnapshot> = {};
  for (const [symbol, snap] of Object.entries(all)) if (snap && typeof snap === 'object') out[symbol] = snap as AlpacaSnapshot;
  return out;
}
