/**
 * How a computer manager answers a trade: yes when the stock offered scored at
 * least as many points a week last season as the one asked for, under the
 * league's scoring. Real managers would answer for themselves.
 */
import type { MarketData } from '@/data/market/types';
import type { ScoringSettings } from '@/domain/points';

import { draftBoard } from './rankings';

export interface TradeAnswer {
  accept: boolean;
  /** Points a week last season: the stock offered, then the one asked for. */
  offered: number;
  asked: number;
}

export function computerAnswer(market: MarketData, season: number, scoring: ScoringSettings, give: string, get: string): TradeAnswer {
  const board = draftBoard(market, season, scoring);
  const pts = (s: string) => board.find((r) => r.symbol === s)?.avgPoints ?? 0;
  const offered = pts(give);
  const asked = pts(get);
  return { accept: offered >= asked, offered, asked };
}
