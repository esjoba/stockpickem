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

/** The rules a roster must keep, in a league or on a public team. */
export type RosterRules = Readonly<{ rosterSize: LeagueSettings['rosterSize']; sectorCaps: LeagueSettings['sectorCaps'] }>;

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
  settings: RosterRules,
): PickCheck {
  if (roster.includes(symbol)) return { ok: false, reason: 'Already on your team' };
  if (taken.has(symbol)) return { ok: false, reason: 'On another team' };
  if (roster.length >= settings.rosterSize) return { ok: false, reason: 'Roster is full' };
  const sector = getStock(symbol).sector;
  const cap = settings.sectorCaps[sector];
  if ((sectorCounts(roster).get(sector) ?? 0) >= cap) {
    return { ok: false, reason: cap === 1 ? `You have your ${sector} stock` : `You have ${cap} ${sector} stocks` };
  }
  return { ok: true };
}

/**
 * Whether `add` can replace `drop` on a roster: the swap must keep every
 * sector within its cap, and `add` must not be on another team.
 */
export function checkSwap(
  drop: string,
  add: string,
  roster: readonly string[],
  taken: ReadonlySet<string>,
  settings: RosterRules,
): PickCheck {
  return checkPick(add, roster.filter((s) => s !== drop), taken, settings);
}

/** The best legal pick from a ranked list, or undefined if none is legal. */
export function bestAvailable(
  ranked: readonly string[],
  roster: readonly string[],
  taken: ReadonlySet<string>,
  settings: RosterRules,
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
