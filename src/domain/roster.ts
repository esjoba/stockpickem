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

/** Bench stocks that could take a sold starter's spot in the lineup. */
export function benchSubs(lineup: readonly string[], roster: readonly string[], drop: string, caps: Record<Sector, number>): string[] {
  if (!lineup.includes(drop)) return [];
  return roster.filter((s) => s !== drop && !lineup.includes(s) && canSwapStarter(drop, s, lineup, caps));
}

/**
 * The lineup after selling `drop` without a replacement: `sub`, a bench stock
 * the manager picked, takes its starting spot, or the spot stays open.
 */
export function sellFromLineup(lineup: readonly string[], drop: string, sub?: string): string[] {
  if (!lineup.includes(drop)) return [...lineup];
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
 * Stocks between the user's team and another team in a league, from `week`
 * on. The user gives `give` and gets `get`: one ticker each, or several
 * joined with commas, so a trade can be two for one or three for two.
 */
export interface Trade {
  week: number;
  /** The other team. */
  team: string;
  give: string;
  get: string;
  at: number;
}

/** The tickers on one side of a trade. */
export function tradeStocks(side: string | readonly string[]): string[] {
  return typeof side === 'string' ? side.split(',').filter(Boolean) : [...side];
}

/** One side of a trade as stored: tickers joined with commas. */
export function joinStocks(list: readonly string[]): string {
  return list.join(',');
}

/** "AAPL", "AAPL and MSFT", "AAPL, MSFT and NVDA". */
export function stockList(side: string | readonly string[]): string {
  const list = tradeStocks(side);
  return list.length <= 1 ? (list[0] ?? '') : `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}`;
}

/**
 * A trade as the roster moves of the side that gives `give` and gets `get`:
 * a swap for each pair, then a sale for each extra stock given and a buy for
 * each extra stock got.
 */
export function tradeMoves(give: string | readonly string[], get: string | readonly string[], week: number, at: number): Transaction[] {
  const out = tradeStocks(give);
  const into = tradeStocks(get);
  const moves: Transaction[] = [];
  for (let i = 0; i < Math.max(out.length, into.length); i++) {
    const t: Transaction = { week, at };
    if (out[i] !== undefined) t.drop = out[i];
    if (into[i] !== undefined) t.add = into[i];
    moves.push(t);
  }
  // Sales first, so a buy always finds the spot a sale freed.
  return [...moves.filter((t) => t.drop !== undefined), ...moves.filter((t) => t.drop === undefined)];
}

/** A roster after a trade: `give` leaves, `get` arrives. */
export function afterTrade(roster: readonly string[], give: readonly string[], get: readonly string[]): string[] {
  return [...roster.filter((s) => !give.includes(s)), ...get];
}

/**
 * Whether a trade keeps both rosters within their size and sector caps.
 * `mine` and `theirs` are the two rosters for the trade's week.
 */
export function checkTrade(
  give: string | readonly string[],
  get: string | readonly string[],
  mine: readonly string[],
  theirs: readonly string[],
  rules: RosterRules,
): PickCheck {
  const out = tradeStocks(give);
  const into = tradeStocks(get);
  if (!out.length) return { ok: false, reason: 'Pick at least one of your stocks to give' };
  if (!into.length) return { ok: false, reason: 'Pick at least one of their stocks to get' };
  const notMine = out.find((s) => !mine.includes(s));
  if (notMine) return { ok: false, reason: `${notMine} is not on your team` };
  const notTheirs = into.find((s) => !theirs.includes(s));
  if (notTheirs) return { ok: false, reason: `${notTheirs} is not on their team` };
  const me = fits(afterTrade(mine, out, into), rules, 'You have');
  if (!me.ok) return me;
  const them = fits(afterTrade(theirs, into, out), rules, 'They have');
  return them.ok ? them : { ok: false, reason: `Their team has no room: ${them.reason.charAt(0).toLowerCase()}${them.reason.slice(1)}` };
}

function fits(roster: readonly string[], rules: RosterRules, who: string): PickCheck {
  if (roster.length > rules.rosterSize) return { ok: false, reason: `${who} ${roster.length} stocks, ${rules.rosterSize} at most` };
  for (const [sector, n] of sectorCounts(roster)) {
    const cap = rules.sectorCaps[sector];
    if (n > cap) return { ok: false, reason: `${who} ${n} ${sector} stocks, ${cap} at most` };
  }
  return { ok: true };
}

/**
 * The lineup after a trade: starters traded away leave, and the stocks that
 * come in start in their place where a starting spot allows. The bench stays
 * as it is: the manager picks who fills a spot still open.
 */
export function lineupAfterTrade(
  lineup: readonly string[],
  give: readonly string[],
  get: readonly string[],
  starters: number,
  caps: Record<Sector, number>,
): string[] {
  const out = lineup.filter((s) => !give.includes(s));
  const room = (s: string) => {
    const sector = getStock(s).sector;
    return out.length < starters && (sectorCounts(out).get(sector) ?? 0) < caps[sector];
  };
  for (const s of get) if (out.length < lineup.length && room(s)) out.push(s);
  return out;
}

/** The other team's side of its trades, as the adds and drops `rosterAt` applies. */
export function tradesFor(trades: readonly Trade[], team: string): Transaction[] {
  return trades.filter((t) => t.team === team).flatMap((t) => tradeMoves(t.get, t.give, t.week, t.at));
}
