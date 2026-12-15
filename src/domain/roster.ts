/**
 * Rosters that change during a season. A team's roster for a week is where it
 * started (its draft, or the stocks a public team was made with) with every
 * add and drop made before that week locked applied in order.
 */
import { checkSwap, type PickCheck, type RosterRules } from './draft';

/** One stock out, one in, from `week` on. */
export interface Transaction {
  week: number;
  drop: string;
  add: string;
  /** When it was made, in milliseconds. */
  at: number;
}

/** The roster in a week, after every transaction up to and including it. */
export function rosterAt(start: readonly string[], transactions: readonly Transaction[], week: number): string[] {
  const roster = [...start];
  for (const t of transactions) {
    if (t.week > week) continue;
    const i = roster.indexOf(t.drop);
    if (i < 0 || roster.includes(t.add)) continue;
    roster[i] = t.add;
  }
  return roster;
}

/**
 * Checks a swap for a week. `taken` holds the stocks other teams own that week;
 * a public team passes an empty set, since any stock is open to it.
 */
export function checkTransaction(
  drop: string,
  add: string,
  roster: readonly string[],
  taken: ReadonlySet<string>,
  rules: RosterRules,
): PickCheck {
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
  const earlier = log.find((t) => t.week === tx.week && t.add === tx.drop);
  if (!earlier) return [...log, tx];
  const rest = log.filter((t) => t !== earlier);
  return earlier.drop === tx.add ? rest : [...rest, { ...tx, drop: earlier.drop }];
}
