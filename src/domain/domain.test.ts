/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { SimulatedMarket } from '@/data/market/simulated';
import { getStock } from '@/data/universe';
import { DEMO_LEAGUE } from '@/game/league';
import { completeDraft, draftOrder, seasonContext, standings, weekMatchups } from '@/game/season';
import { EMPTY_SEASON } from '@/state/store';

import { isTradingDay, lastClosedTradingDay, nyseHolidays, phaseAt, seasonWeeks } from './calendar';
import { checkPick, checkSwap, sectorCounts, snakeOrder } from './draft';
import { DEFAULT_SETTINGS } from './rules';
import { roundRobin } from './schedule';
import { periodReturn } from './scoring';
import { DEFAULT_SCORING, outcome, stockPoints, weekBoard } from './points';
import { capsFillRoster, sectorCapsFor } from './rules';
import { makeSeries } from '@/data/market/types';

test('NYSE holidays for 2026', () => {
  const h = nyseHolidays(2026);
  for (const d of ['2026-01-01', '2026-01-19', '2026-02-16', '2026-04-03', '2026-05-25', '2026-06-19', '2026-07-03', '2026-09-07', '2026-11-26', '2026-12-25']) {
    assert.ok(h.has(d), `${d} should be a holiday`);
  }
  assert.equal(h.size, 10);
  // New Year's Day 2022 fell on a Saturday: no Friday closure.
  assert.ok(isTradingDay('2021-12-31'));
});

test('season weeks start on the first Monday and end in November', () => {
  const weeks = seasonWeeks(2026);
  assert.equal(weeks[0].monday, '2026-01-05');
  assert.equal(weeks.at(-1)!.friday, '2026-11-27');
  assert.equal(weeks.length, 47);
  // Lock is Monday 09:00 in Tokyo, which is Monday 00:00 UTC.
  assert.equal(weeks[0].lockAt.toISOString(), '2026-01-05T00:00:00.000Z');
  // Winter close: 16:00 New York is 21:00 UTC. Summer close: 20:00 UTC.
  assert.equal(weeks[0].endAt.toISOString(), '2026-01-09T21:00:00.000Z');
  const june = weeks.find((w) => w.monday === '2026-06-08')!;
  assert.equal(june.endAt.toISOString(), '2026-06-12T20:00:00.000Z');
  // Good Friday week ends on Thursday.
  const easter = weeks.find((w) => w.monday === '2026-03-30')!;
  assert.equal(easter.days.length, 4);
  assert.equal(easter.endAt.toISOString(), '2026-04-02T20:00:00.000Z');
});

test('phases through the year', () => {
  assert.equal(phaseAt(new Date('2026-12-15T12:00:00Z')).kind, 'offseason');
  const dec = phaseAt(new Date('2026-12-15T12:00:00Z'));
  assert.equal(dec.kind === 'offseason' && dec.nextSeason, 2027);
  const wed = phaseAt(new Date('2026-06-10T21:30:00Z'));
  assert.equal(wed.kind, 'live');
  assert.equal(wed.kind === 'live' && wed.week.monday, '2026-06-08');
  const sat = phaseAt(new Date('2026-06-13T12:00:00Z'));
  assert.equal(sat.kind, 'upcoming');
  assert.equal(sat.kind === 'upcoming' && sat.week.monday, '2026-06-15');
});

test('last closed trading day respects the New York close', () => {
  assert.equal(lastClosedTradingDay(new Date('2026-06-10T19:59:00Z')), '2026-06-09');
  assert.equal(lastClosedTradingDay(new Date('2026-06-10T20:00:00Z')), '2026-06-10');
  assert.equal(lastClosedTradingDay(new Date('2026-06-13T12:00:00Z')), '2026-06-12');
});

test('snake order reverses every other round', () => {
  assert.deepEqual(snakeOrder(['a', 'b', 'c'], 3), ['a', 'b', 'c', 'c', 'b', 'a', 'a', 'b', 'c']);
});

test('sector caps follow the size of each sector', () => {
  const caps = sectorCapsFor(14);
  assert.equal(caps['Information Technology'], 3);
  assert.equal(caps.Industrials, 3);
  assert.equal(caps.Financials, 3);
  assert.equal(caps['Health Care'], 2);
  assert.equal(caps.Energy, 1);
  assert.equal(caps.Utilities, 1);
  assert.ok(capsFillRoster(caps, 14));
});

test('sector cap blocks one stock too many', () => {
  const roster = ['AAPL', 'MSFT', 'NVDA'];
  assert.equal(getStock('ORCL').sector, 'Information Technology');
  assert.equal(checkPick('ORCL', roster, new Set(roster), DEFAULT_SETTINGS).ok, false);
  assert.equal(checkPick('JPM', roster, new Set(roster), DEFAULT_SETTINGS).ok, true);
  assert.equal(checkPick('AAPL', [], new Set(['AAPL']), DEFAULT_SETTINGS).ok, false);
  // Energy allows one: a second is refused, but swapping the first for it is fine.
  assert.equal(checkPick('CVX', ['XOM'], new Set(['XOM']), DEFAULT_SETTINGS).ok, false);
  assert.equal(checkSwap('XOM', 'CVX', ['XOM'], new Set(['XOM']), DEFAULT_SETTINGS).ok, true);
});

test('points: one per percent, plus sector and overall bonuses', () => {
  const market = new SimulatedMarket('2026-06-12');
  const week = seasonWeeks(2026).find((w) => w.monday === '2026-06-08')!;
  const board = weekBoard(market, week.days);
  const best = [...board.overallRank.entries()].find(([, r]) => r === 1)![0];
  const p = stockPoints(board, best, DEFAULT_SCORING)!;
  assert.equal(p.overallBonus, 6);
  assert.equal(p.sectorBonus, 3);
  assert.ok(Math.abs(p.fromReturn - p.ret * 100) < 1e-9);
  assert.ok(Math.abs(p.total - (p.ret * 100 + 9)) < 1e-9);
  // A stock outside the top three of everything gets only its return.
  const plain = [...board.overallRank.entries()].find(([s, r]) => r > 3 && board.sectorRank.get(s)! > 3)![0];
  const q = stockPoints(board, plain, DEFAULT_SCORING)!;
  assert.equal(q.sectorBonus + q.overallBonus, 0);
  // Every sector has exactly one sector winner.
  assert.equal([...board.sectorRank.values()].filter((r) => r === 1).length, 11);
});

test('round robin meets everyone once', () => {
  const teams = ['a', 'b', 'c', 'd', 'e', 'f'];
  const met = new Set<string>();
  for (const round of roundRobin(teams)) {
    const seen = new Set<string>();
    for (const [x, y] of round) {
      assert.ok(!seen.has(x) && !seen.has(y));
      seen.add(x);
      seen.add(y);
      met.add([x, y].sort().join());
    }
  }
  assert.equal(met.size, 15);
});

test('week return runs from the first open to the last close', () => {
  const s = makeSeries('X', [
    { d: '2026-06-05', o: 90, c: 95 },
    { d: '2026-06-08', o: 100, c: 101 },
    { d: '2026-06-09', o: 101, c: 110 },
  ]);
  const r = periodReturn(s, ['2026-06-08', '2026-06-09', '2026-06-10']);
  assert.ok(r);
  assert.equal(r.daysCounted, 2);
  assert.ok(Math.abs(r.ret - 0.1) < 1e-12);
  assert.equal(outcome(12.341, 12.339), 'tie');
  assert.equal(outcome(12.35, 12.33), 'win');
});

test('a full auto draft respects every rule', () => {
  const market = new SimulatedMarket('2026-12-11');
  const picks = completeDraft(DEMO_LEAGUE, 2026, market, []);
  const s = DEFAULT_SETTINGS;
  assert.equal(picks.length, s.teamCount * s.rosterSize);
  assert.equal(new Set(picks.map((p) => p.symbol)).size, picks.length);
  const order = draftOrder(DEMO_LEAGUE, 2026);
  assert.equal(picks[0].teamId, order[0]);
  assert.equal(picks[s.teamCount].teamId, order[s.teamCount - 1]);
  for (const t of DEMO_LEAGUE.teams) {
    const roster = picks.filter((p) => p.teamId === t.id).map((p) => p.symbol);
    assert.equal(roster.length, s.rosterSize);
    for (const [sector, n] of sectorCounts(roster)) assert.ok(n <= s.sectorCaps[sector]);
  }
});

test('a finished season has a full table and a champion bracket', () => {
  const now = new Date('2026-12-15T12:00:00Z');
  const market = new SimulatedMarket(lastClosedTradingDay(now));
  const ctx = seasonContext(DEMO_LEAGUE, 2026, phaseAt(now), EMPTY_SEASON, market);
  const table = standings(ctx, now);
  const games = table.reduce((n, r) => n + r.wins + r.losses + r.ties, 0);
  assert.equal(games, ctx.regularWeeks * DEMO_LEAGUE.teams.length);
  const final = weekMatchups(ctx, ctx.weeks.length, now);
  assert.equal(final.length, 2);
  assert.equal(final[0].kind, 'final');
});

test('real price files read into a market and clip to a day', async () => {
  const { RemoteMarket } = await import('@/data/market/remote');
  const files = [
    { version: 1, year: 2025, days: ['2025-12-30', '2025-12-31'], bars: { AAPL: [[100, 101], [101, 102]] as Array<[number, number] | null>, SPY: [[500, 501], [501, 502]] as Array<[number, number] | null> } },
    { version: 1, year: 2026, days: ['2026-01-02', '2026-01-05'], bars: { AAPL: [null, [103, 104]] as Array<[number, number] | null>, SPY: [[502, 503], [503, 504]] as Array<[number, number] | null> } },
  ];
  const m = new RemoteMarket(files, '2026-01-05', 'v1');
  assert.deepEqual(m.series('AAPL').bars.map((b) => b.d), ['2025-12-30', '2025-12-31', '2026-01-05']);
  assert.equal(m.benchmark().bars.length, 4);
  const earlier = m.clip('2025-12-31', 'v1');
  assert.equal(earlier.series('AAPL').bars.length, 2);
  assert.equal(earlier.asOf, '2025-12-31');
  assert.equal(m.series('MSFT').bars.length, 0);
});
