/**
 * Starting spots by sector. A lineup holds at most a set number of starters
 * from each sector, sized like the roster caps but for the starters, so a
 * starter can only make way for a bench stock whose sector still has room.
 */
import { SECTORS, getStock, type Sector } from '@/data/universe';

import { sectorCounts, type RosterRules } from './draft';
import { sectorCapsFor } from './rules';

export type LineupRules = RosterRules & Readonly<{ starters: number }>;

/** Most starters from each sector: sized by the index like the roster caps, never above them. */
export function starterCaps(rules: LineupRules): Record<Sector, number> {
  const sized = sectorCapsFor(rules.starters);
  const caps = {} as Record<Sector, number>;
  for (const s of SECTORS) caps[s] = Math.min(sized[s], rules.sectorCaps[s]);
  return caps;
}

/**
 * Whether a starter and a stock off the lineup can switch places. A stock from
 * the same sector always can; otherwise its sector needs a free starting spot.
 */
export function canSwapStarter(starter: string, incoming: string, starters: readonly string[], caps: Record<Sector, number>): boolean {
  const sector = getStock(incoming).sector;
  if (getStock(starter).sector === sector) return true;
  return (sectorCounts(starters).get(sector) ?? 0) < caps[sector];
}

/** Sectors whose starting spots are all taken. */
export function fullStarterSectors(starters: readonly string[], caps: Record<Sector, number>): Set<Sector> {
  const counts = sectorCounts(starters);
  return new Set(SECTORS.filter((s) => (counts.get(s) ?? 0) >= caps[s]));
}

/**
 * A lineup of `n` from the roster in its order, within the starting spots. If
 * the caps leave too few, the rest fill in roster order so the lineup is full.
 */
export function defaultStarters(roster: readonly string[], n: number, caps: Record<Sector, number>): string[] {
  const out: string[] = [];
  const counts = new Map<Sector, number>();
  for (const s of roster) {
    if (out.length >= n) break;
    const sector = getStock(s).sector;
    const c = counts.get(sector) ?? 0;
    if (c < caps[sector]) {
      out.push(s);
      counts.set(sector, c + 1);
    }
  }
  for (const s of roster) {
    if (out.length >= n) break;
    if (!out.includes(s)) out.push(s);
  }
  return roster.filter((s) => out.includes(s));
}

/**
 * The week's hero: the latest pick made for this week or before, while it
 * still starts. Without one, the first starter is the hero.
 */
export function heroFor(starters: readonly string[], picks: Readonly<Record<string, string>> | undefined, week: number): string | undefined {
  let best: string | undefined;
  let bestWeek = -Infinity;
  for (const [k, symbol] of Object.entries(picks ?? {})) {
    const w = Number(k);
    if (w <= week && w > bestWeek) {
      best = symbol;
      bestWeek = w;
    }
  }
  return best && starters.includes(best) ? best : starters[0];
}

export interface LineupProblem {
  sector: Sector;
  /** Over the starting spots, or over the team's spots. */
  kind: 'starting' | 'team';
  count: number;
  cap: number;
}

/** Sectors where a lineup or roster holds more stocks than the rules allow. */
export function lineupProblems(roster: readonly string[], starters: readonly string[], rules: LineupRules): LineupProblem[] {
  const caps = starterCaps(rules);
  const starting = sectorCounts(starters);
  const team = sectorCounts(roster);
  const out: LineupProblem[] = [];
  for (const sector of SECTORS) {
    const t = team.get(sector) ?? 0;
    if (t > rules.sectorCaps[sector]) out.push({ sector, kind: 'team', count: t, cap: rules.sectorCaps[sector] });
    const s = starting.get(sector) ?? 0;
    if (s > caps[sector]) out.push({ sector, kind: 'starting', count: s, cap: caps[sector] });
  }
  return out;
}
