/** The snake draft: pick order and what a team may pick. */
import { getStock, type Sector } from '@/data/universe';

import type { LeagueSettings } from './rules';

export interface Pick {
  overall: number;
  round: number;
  /** 1-based position within the round. */
  slot: number;
  teamId: string;
  symbol: string;
}

/** The team on the clock for each overall pick. Even rounds run backwards. */
export function snakeOrder(order: readonly string[], rounds: number): string[] {
  const out: string[] = [];
  for (let r = 0; r < rounds; r++) out.push(...(r % 2 === 0 ? order : [...order].reverse()));
  return out;
}

export function pickPosition(overall: number, teams: number): { round: number; slot: number } {
  const round = Math.floor((overall - 1) / teams) + 1;
  const inRound = ((overall - 1) % teams) + 1;
  return { round, slot: inRound };
}

export function sectorCounts(symbols: readonly string[]): Map<Sector, number> {
  const counts = new Map<Sector, number>();
  for (const s of symbols) {
    const sector = getStock(s).sector;
    counts.set(sector, (counts.get(sector) ?? 0) + 1);
  }
  return counts;
}

export type PickCheck = { ok: true } | { ok: false; reason: string };

export function checkPick(
  symbol: string,
  roster: readonly string[],
  taken: ReadonlySet<string>,
  settings: LeagueSettings,
): PickCheck {
  if (taken.has(symbol)) return { ok: false, reason: 'Already drafted' };
  if (roster.length >= settings.rosterSize) return { ok: false, reason: 'Roster is full' };
  const sector = getStock(symbol).sector;
  if ((sectorCounts(roster).get(sector) ?? 0) >= settings.sectorCap) {
    return { ok: false, reason: `${settings.sectorCap} ${sector} stocks already` };
  }
  return { ok: true };
}

/** The best legal pick from a ranked list, or undefined if none is legal. */
export function bestAvailable(
  ranked: readonly string[],
  roster: readonly string[],
  taken: ReadonlySet<string>,
  settings: LeagueSettings,
): string | undefined {
  return ranked.find((s) => checkPick(s, roster, taken, settings).ok);
}

export function rosters(picks: readonly Pick[]): Map<string, string[]> {
  const out = new Map<string, string[]>();
  for (const p of picks) {
    const list = out.get(p.teamId) ?? [];
    list.push(p.symbol);
    out.set(p.teamId, list);
  }
  return out;
}
