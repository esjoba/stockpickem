/**
 * Rosters that change during a season. A team's roster for a week is where it
 * started (its draft, or the stocks a public team was made with) with every
 * add and drop made before that week locked applied in order.
 */
import { getStock, type Sector } from '@/data/universe';

import { checkPick, checkSwap, sectorCounts, type PickCheck, type RosterRules } from './draft';
import { canSwapStarter } from './lineup';

/**
 * A roster change from `week` on: one stock out and one in, or a sale alone
 * (only `drop`, leaving a free spot) or a buy into a free spot (only `add`).
 */
export interface Transaction {
  week: number;
  drop?: string;
  add?: string;
  /** When it was made, in milliseconds. */
  at: number;
}

/** The roster in a week, after every transaction up to and including it. */
export function rosterAt(start: readonly string[], transactions: readonly Transaction[], week: number): string[] {
  const roster = [...start];
  for (const t of transactions) {
    if (t.week > week) continue;
    if (t.add !== undefined && roster.includes(t.add)) continue;
    if (t.drop === undefined) {
      if (t.add !== undefined) roster.push(t.add);
      continue;
    }
    const i = roster.indexOf(t.drop);
    if (i < 0) continue;
    if (t.add === undefined) roster.splice(i, 1);
    else roster[i] = t.add;
  }
  return roster;
}

/**
 * Checks a swap for a week, or a buy into a free spot when `drop` is undefined.
 * `taken` holds the stocks other teams own that week; a public team passes an
 * empty set, since any stock is open to it.
 */
export function checkTransaction(
  drop: string | undefined,
  add: string,
  roster: readonly string[],
  taken: ReadonlySet<string>,
  rules: RosterRules,
): PickCheck {
  if (drop === undefined) return checkPick(add, roster, taken, rules);
  if (!roster.includes(drop)) return { ok: false, reason: `${drop} is not on your team` };
  if (add === drop) return { ok: false, reason: 'Already on your team' };
  return checkSwap(drop, add, roster, taken, rules);
}

/**
 * Keeps a lineup in step with a swap: the added stock starts in the dropped
 * stock's place, so a starter swapped out is replaced rather than lost.
 */
export function swapInLineup(lineup: readonly string[], drop: string, add: string): string[] {
  return lineup.map((s) => (s === drop ? add : s));
}

/**
 * The lineup after selling `drop` without a replacement: a starter sold makes
 * way for the first bench stock that can take its starting spot, if any.
 */
export function sellFromLineup(
  lineup: readonly string[],
  roster: readonly string[],
  drop: string,
  caps: Record<Sector, number>,
): string[] {
  if (!lineup.includes(drop)) return [...lineup];
  const sub = roster.find((s) => s !== drop && !lineup.includes(s) && canSwapStarter(drop, s, lineup, caps));
  return sub ? swapInLineup(lineup, drop, sub) : lineup.filter((s) => s !== drop);
}

/** The lineup after buying `add` into a free spot: it starts if a starting spot in its sector is free. */
export function buyIntoLineup(lineup: readonly string[], add: string, starters: number, caps: Record<Sector, number>): string[] {
  const sector = getStock(add).sector;
  const open = lineup.length < starters && (sectorCounts(lineup).get(sector) ?? 0) < caps[sector];
  return open ? [...lineup, add] : [...lineup];
}

/**
 * Week numbers across seasons for a team that plays on from year to year, such
 * as a public team: season 2027 week 3 is 202703.
 */
export function weekKey(season: number, week: number): number {
  return season * 100 + week;
}

export function fromWeekKey(key: number): { season: number; week: number } {
  return { season: Math.floor(key / 100), week: key % 100 };
}

/**
 * Adds a transaction to a log. A stock added and dropped again before the same
 * week locks never played, so the two moves fold into one, or into none when
 * the original stock comes back.
 */
export function recordTransaction(log: readonly Transaction[], tx: Transaction): Transaction[] {
  const earlier = tx.drop === undefined ? undefined : log.find((t) => t.week === tx.week && t.add === tx.drop);
  if (!earlier) return [...log, tx];
  const rest = log.filter((t) => t !== earlier);
  if (earlier.drop === tx.add) return rest;
  const merged: Transaction = { ...tx };
  if (earlier.drop === undefined) delete merged.drop;
  else merged.drop = earlier.drop;
  return [...rest, merged];
}

/**
 * A stock for a stock between the user's team and another team in a league,
 * from `week` on. The user gives `give` and gets `get`.
 */
export interface Trade {
  week: number;
  /** The other team. */
  team: string;
  give: string;
  get: string;
  at: number;
}

/**
 * Whether a trade keeps both rosters within their sector caps. `mine` and
 * `theirs` are the two rosters for the trade's week.
 */
export function checkTrade(give: string, get: string, mine: readonly string[], theirs: readonly string[], rules: RosterRules): PickCheck {
  if (!mine.includes(give)) return { ok: false, reason: `${give} is not on your team` };
  if (!theirs.includes(get)) return { ok: false, reason: `${get} is not on their team` };
  const none = new Set<string>();
  const me = checkSwap(give, get, mine, none, rules);
  if (!me.ok) return me;
  const them = checkSwap(get, give, theirs, none, rules);
  return them.ok ? them : { ok: false, reason: `Their team has no room: ${them.reason.replace(/^You have/, 'they have')}` };
}

/** The other team's side of its trades, as the adds and drops `rosterAt` applies. */
export function tradesFor(trades: readonly Trade[], team: string): Transaction[] {
  return trades.filter((t) => t.team === team).map((t) => ({ week: t.week, drop: t.get, add: t.give, at: t.at }));
}
