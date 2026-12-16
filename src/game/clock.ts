/**
 * The game's clock and its market data.
 *
 * Live follows real time. The demo clock stops on a Wednesday evening in June
 * 2026, halfway through a week, so the in-season screens can be tried in
 * December, when the real season is over.
 */
import { useEffect, useMemo, useState } from 'react';

import { SimulatedMarket } from '@/data/market/simulated';
import { remoteMarketAt, usePriceStatus } from '@/data/market/source';
import type { MarketData } from '@/data/market/types';
import { lastClosedTradingDay, lastOpenedTradingDay, phaseAt, type SeasonPhase } from '@/domain/calendar';
import { useAppState, type ClockMode } from '@/state/store';

export const DEMO_NOW = new Date('2026-06-10T21:30:00Z');

const markets = new Map<string, MarketData>();

/**
 * Real prices when they are loaded, simulated ones until then. Real prices
 * include the day being traded, its latest prices as the close so far.
 */
export function marketAt(now: Date): MarketData {
  const asOf = lastClosedTradingDay(now);
  const remote = remoteMarketAt(lastOpenedTradingDay(now));
  if (remote) {
    const hit = markets.get(remote.id);
    if (hit) return hit;
    markets.set(remote.id, remote);
    return remote;
  }
  let m = markets.get(asOf);
  if (!m) {
    m = new SimulatedMarket(asOf);
    markets.set(asOf, m);
  }
  return m;
}

function nowFor(mode: ClockMode): Date {
  return mode === 'demo' ? DEMO_NOW : new Date();
}

/** The current moment, ticking every `everyMs` on the live clock. */
export function useNow(everyMs = 30_000): Date {
  const { clock } = useAppState();
  const [now, setNow] = useState(() => nowFor(clock));
  useEffect(() => {
    setNow(nowFor(clock));
    if (clock === 'demo') return;
    const id = setInterval(() => setNow(new Date()), everyMs);
    return () => clearInterval(id);
  }, [clock, everyMs]);
  return now;
}

export interface GameClock {
  now: Date;
  phase: SeasonPhase;
  market: MarketData;
  mode: ClockMode;
}

export function useGameClock(everyMs?: number): GameClock {
  const now = useNow(everyMs);
  const { clock } = useAppState();
  // Re-derive the market when real prices arrive or more years load.
  const prices = usePriceStatus();
  return useMemo(() => ({ now, phase: phaseAt(now), market: marketAt(now), mode: clock }), [now, clock, prices]);
}
