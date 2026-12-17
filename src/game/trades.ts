/**
 * How a computer manager answers a trade: yes when the stocks offered scored at
 * least as many points a week last season, together, as the ones asked for,
 * under the league's scoring. Real managers answer for themselves.
 */
import type { MarketData } from '@/data/market/types';
import type { ScoringSettings } from '@/domain/points';
import { tradeStocks } from '@/domain/roster';

import { draftBoard } from './rankings';

export interface TradeAnswer {
  accept: boolean;
  /** Points a week last season, summed: the stocks offered, then the ones asked for. */
  offered: number;
  asked: number;
}

export function computerAnswer(
  market: MarketData,
  season: number,
  scoring: ScoringSettings,
  give: string | readonly string[],
  get: string | readonly string[],
): TradeAnswer {
  const board = draftBoard(market, season, scoring);
  const pts = (side: string | readonly string[]) =>
    tradeStocks(side).reduce((sum, s) => sum + (board.find((r) => r.symbol === s)?.avgPoints ?? 0), 0);
  const offered = pts(give);
  const asked = pts(get);
  return { accept: offered >= asked, offered, asked };
}
