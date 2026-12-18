/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { SimulatedMarket } from '@/data/market/simulated';
import { getStock } from '@/data/universe';
import { DEMO_LEAGUE, DRAFT_ROOM_OPENS_MS, OPEN_SPOT, applyEdits, draftRoomOpensAt, fromOnline, isAdmin, leagueInviteCode, leaguePhaseAt, makeLeague, nextDraftSeason, removeProblem, teamById, toggleAdmin, userTeam } from '@/game/league';
import { BADGES, BADGE_RULES, badgeCounts, beatsItsUsual, earnedBadges } from '@/game/badges';
import { benchPointsIn, playedWeeks, rangeWeeks, seasonAwards, stockRanking, teamInsights } from '@/game/insights';
import { boardSeasonLabel, boardSeasonOf, draftBoard } from '@/game/rankings';
import { lastFinishedWeek, leaderboard, matchDaily, publicEditWeek, publicMatch, suggestedRoster } from '@/game/publicGame';
import { completeDraft, draftOrder, editableWeek, matchupFor, ownersAt, practiceFor, practiceMondayNow, rosterFor, seasonContext, standings, startersFor, weekMatchups } from '@/game/season';
import { EMPTY_SEASON, withPending, withTrades, type OnlineLeague, type SeasonSave, type TradeOffer } from '@/state/store';

import { gameWeekMonday, isTradingDay, lastClosedTradingDay, lastOpenedTradingDay, nextSeasonOf, nyseHolidays, phaseAt, previousSeasonOf, seasonLabel, seasonWeeks, seasonYear, splitPhaseAt, splitSeason } from './calendar';
import { checkPick, checkSwap, sectorCounts, snakeOrder } from './draft';
import { DEFAULT_SETTINGS } from './rules';
import { bracketSeeds, roundRobin } from './schedule';
import { afterTrade, benchSubs, buyIntoLineup, checkTrade, checkTransaction, fromWeekKey, joinStocks, lineupAfterTrade, recordTransaction, rosterAt, sellFromLineup, stockList, swapInLineup, tradeMoves, tradesFor, weekKey } from './roster';
import { periodReturn } from './scoring';
import { DEFAULT_SCORING, leagueScore, lineupPoints, outcome, pairBySector, stockPoints, weekBoard } from './points';
import { capsFillRoster, draftLengthMs, draftTimeProblem, firstLeagueWeek, playoffWeeks, sectorCapsFor, tradeOfferExpiresAt } from './rules';
import { canSwapStarter, defaultStarters, dropInLineup, heroFor, lineupChecks, lineupProblems, shouldRemind, starterCaps } from './lineup';
import { makeSeries } from '@/data/market/types';
import { gradeUniverse, type StockMetrics } from './grades';
import { lineupHistory, normalCdf, projectMatch, weeksBefore, winPercent } from './projection';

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
  // Lock is Sunday 23:59 Central European time: CET (UTC+1) in winter, CEST (UTC+2) in summer.
  assert.equal(weeks[0].lockAt.toISOString(), '2026-01-04T22:59:00.000Z');
  assert.equal(weeks.find((w) => w.monday === '2026-06-08')!.lockAt.toISOString(), '2026-06-07T21:59:00.000Z');
  // Summer time starts on 29 March 2026 at 01:00 UTC and ends on 25 October.
  assert.equal(weeks.find((w) => w.monday === '2026-03-30')!.lockAt.toISOString(), '2026-03-29T21:59:00.000Z');
  assert.equal(weeks.find((w) => w.monday === '2026-10-26')!.lockAt.toISOString(), '2026-10-25T22:59:00.000Z');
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

test('a league played online shows each manager on their own team', () => {
  const online: OnlineLeague = {
    league: DEMO_LEAGUE,
    inviteCode: 'K7QX2M',
    members: [
      { userId: 'u1', teamId: 'you', teamName: 'Bull Run', manager: 'Esben' },
      { userId: 'u2', teamId: 'maya', teamName: 'Moonshots', manager: 'Friend' },
    ],
    drafts: {},
    seasons: {},
    offers: [],
  };
  const asFriend = fromOnline(online, 'u2');
  assert.equal(userTeam(asFriend).id, 'maya');
  assert.equal(userTeam(asFriend).name, 'Moonshots');
  assert.equal(teamById(asFriend, 'you').isUser, false);
  assert.equal(teamById(asFriend, 'you').human, true);
  assert.equal(teamById(asFriend, 'you').manager, 'Esben');
  assert.equal(teamById(asFriend, 'jonas').human, false);
  assert.equal(leagueInviteCode(asFriend), 'K7QX2M');
  // The league's maker stays its admin; the friend is not one.
  assert.equal(isAdmin(asFriend), false);
  assert.equal(isAdmin(fromOnline(online, 'u1')), true);
  // A removed manager's team shows as an open spot only once nobody manages it.
  assert.equal(teamById(applyEdits(asFriend, { removed: ['you', 'jonas'] }), 'you').name, 'Bull Run');
  assert.equal(teamById(applyEdits(asFriend, { removed: ['you', 'jonas'] }), 'jonas').name, OPEN_SPOT);
});

test("a league played online plays the other managers' lineups and their trades", () => {
  const now = new Date('2026-12-15T12:00:00Z');
  const market = new SimulatedMarket(lastClosedTradingDay(now));
  const online: OnlineLeague = {
    league: DEMO_LEAGUE,
    inviteCode: 'K7QX2M',
    members: [
      { userId: 'u1', teamId: 'you', teamName: 'Bull Run', manager: 'Esben' },
      { userId: 'u2', teamId: 'maya', teamName: 'Moonshots', manager: 'Friend' },
    ],
    drafts: {},
    seasons: {},
    offers: [],
  };
  const league = fromOnline(online, 'u2');
  const plain = seasonContext(league, 2026, phaseAt(now), EMPTY_SEASON, market);
  const esben = rosterFor(plain, 'you', 10);
  const lineup = esben.slice(4, 14);
  const his: SeasonSave = { ...EMPTY_SEASON, lineups: { '10': lineup } };
  const ctx = seasonContext(league, 2026, phaseAt(now), { ...EMPTY_SEASON, others: { you: his } }, market);
  assert.deepEqual(startersFor(ctx, 'you', 12), lineup);

  const mine = rosterFor(ctx, 'maya', 20);
  const offer: TradeOffer = { id: 1, season: 2026, week: 20, fromTeam: 'you', toTeam: 'maya', give: esben[5], get: mine[0], status: 'accepted', at: 1 };
  const traded = seasonContext(league, 2026, phaseAt(now), { ...withTrades(EMPTY_SEASON, 'maya', [offer]), others: { you: withTrades(his, 'you', [offer]) } }, market);
  assert.ok(rosterFor(traded, 'you', 20).includes(mine[0]));
  assert.ok(!rosterFor(traded, 'you', 20).includes(esben[5]));
  assert.ok(rosterFor(traded, 'maya', 20).includes(esben[5]));
  assert.deepEqual(rosterFor(traded, 'you', 19), esben);
  // The stock he got starts where the one he gave did.
  assert.ok(startersFor(traded, 'you', 20).includes(mine[0]));
  // Each stock still has one owner.
  const owners = ownersAt(traded, 20);
  assert.equal(owners.get(mine[0]), 'you');
  assert.equal(owners.get(esben[5]), 'maya');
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

  // Today's prices so far join as the last day, until the year file has it.
  const today = { version: 1, day: '2026-01-06', updatedAt: '2026-01-06T17:00:00Z', bars: { AAPL: [104, 110] as [number, number] } };
  const live = new RemoteMarket(files, '2026-01-06', 'v2', {}, today);
  assert.deepEqual(live.series('AAPL').bars.at(-1), { d: '2026-01-06', o: 104, c: 110 });
  assert.equal(live.clip('2026-01-05', 'v2').series('AAPL').bars.length, 3);
  assert.equal(new RemoteMarket(files, '2026-01-05', 'v2', {}, { ...today, day: '2026-01-05' }).series('AAPL').bars.length, 3);
});

test('the market day turns at the New York open', () => {
  assert.equal(lastOpenedTradingDay(new Date('2026-12-17T14:00:00Z')), '2026-12-16');
  assert.equal(lastOpenedTradingDay(new Date('2026-12-17T14:30:00Z')), '2026-12-17');
  assert.equal(lastClosedTradingDay(new Date('2026-12-17T14:30:00Z')), '2026-12-16');
  assert.equal(lastOpenedTradingDay(new Date('2026-12-19T12:00:00Z')), '2026-12-18');
});

test('transactions apply from their week on', () => {
  const start = ['AAPL', 'MSFT', 'XOM'];
  const txs = [
    { week: 3, drop: 'XOM', add: 'CVX', at: 1 },
    { week: 5, drop: 'CVX', add: 'COP', at: 2 },
  ];
  assert.deepEqual(rosterAt(start, txs, 2), ['AAPL', 'MSFT', 'XOM']);
  assert.deepEqual(rosterAt(start, txs, 3), ['AAPL', 'MSFT', 'CVX']);
  assert.deepEqual(rosterAt(start, txs, 9), ['AAPL', 'MSFT', 'COP']);
  assert.deepEqual(swapInLineup(['MSFT', 'XOM'], 'XOM', 'CVX'), ['MSFT', 'CVX']);
  assert.equal(checkTransaction('NVDA', 'CVX', start, new Set(), DEFAULT_SETTINGS).ok, false);
  assert.equal(checkTransaction('XOM', 'CVX', start, new Set(['CVX']), DEFAULT_SETTINGS).ok, false);
  assert.equal(checkTransaction('XOM', 'CVX', start, new Set(), DEFAULT_SETTINGS).ok, true);
  assert.equal(weekKey(2027, 3), 202703);
  assert.deepEqual(fromWeekKey(202703), { season: 2027, week: 3 });
});

test('a stock added and dropped in one week folds into one move', () => {
  const a = recordTransaction([], { week: 4, drop: 'XOM', add: 'CVX', at: 1 });
  const b = recordTransaction(a, { week: 4, drop: 'CVX', add: 'COP', at: 2 });
  assert.deepEqual(b.map((t) => [t.drop, t.add]), [['XOM', 'COP']]);
  assert.deepEqual(recordTransaction(b, { week: 4, drop: 'COP', add: 'XOM', at: 3 }), []);
  assert.equal(recordTransaction(a, { week: 5, drop: 'CVX', add: 'COP', at: 2 }).length, 2);
});

test('a sale leaves an open spot that a buy fills', () => {
  const start = ['AAPL', 'MSFT', 'XOM'];
  const txs = [
    { week: 3, drop: 'XOM', at: 1 },
    { week: 5, add: 'CVX', at: 2 },
  ];
  assert.deepEqual(rosterAt(start, txs, 2), ['AAPL', 'MSFT', 'XOM']);
  assert.deepEqual(rosterAt(start, txs, 4), ['AAPL', 'MSFT']);
  assert.deepEqual(rosterAt(start, txs, 5), ['AAPL', 'MSFT', 'CVX']);
  // A buy needs a free spot: a full roster refuses it, a roster one short takes it.
  const full = Array.from({ length: DEFAULT_SETTINGS.rosterSize }, (_, i) => start[i % 3] + i);
  assert.equal(checkTransaction(undefined, 'CVX', full, new Set(), DEFAULT_SETTINGS).ok, false);
  assert.equal(checkTransaction(undefined, 'CVX', ['AAPL', 'MSFT'], new Set(), DEFAULT_SETTINGS).ok, true);
  assert.equal(checkTransaction(undefined, 'CVX', ['AAPL', 'MSFT'], new Set(['CVX']), DEFAULT_SETTINGS).ok, false);
  // Selling what was bought the same week undoes both; a sale then a buy that week stays a swap.
  assert.deepEqual(recordTransaction([{ week: 4, add: 'CVX', at: 1 }], { week: 4, drop: 'CVX', at: 2 }), []);
  const sold = recordTransaction([], { week: 4, drop: 'XOM', at: 1 });
  assert.equal(recordTransaction(sold, { week: 4, add: 'CVX', at: 2 }).length, 2);
});

test('a sold starter’s spot goes to the bench stock the manager picks, or stays open; a buy starts if there is room', () => {
  const caps = starterCaps(DEFAULT_SETTINGS);
  const lineup = ['AAPL', 'JPM', 'XOM'];
  assert.deepEqual(benchSubs(lineup, ['AAPL', 'JPM', 'XOM', 'CVX'], 'XOM', caps), ['CVX']);
  assert.deepEqual(benchSubs(lineup, ['AAPL', 'JPM', 'XOM', 'CVX'], 'CVX', caps), []);
  assert.deepEqual(sellFromLineup(lineup, 'XOM', 'CVX'), ['AAPL', 'JPM', 'CVX']);
  assert.deepEqual(sellFromLineup(lineup, 'XOM'), ['AAPL', 'JPM']);
  assert.deepEqual(sellFromLineup(lineup, 'CVX'), lineup);
  assert.deepEqual(buyIntoLineup(['AAPL', 'JPM'], 'XOM', 3, caps), ['AAPL', 'JPM', 'XOM']);
  assert.deepEqual(buyIntoLineup(['AAPL', 'JPM', 'MSFT'], 'XOM', 3, caps), ['AAPL', 'JPM', 'MSFT']);
});

test('orders placed during a December week go through as the moves they stand for', () => {
  const save: SeasonSave = {
    ...EMPTY_SEASON,
    lineups: { '1': ['AAPL', 'XOM'] },
    pending: [
      { tx: { week: 1, drop: 'XOM', at: 1 }, starters: ['AAPL'] },
      { trade: { week: 1, team: 't2', give: 'AAPL', get: 'MSFT', at: 2 }, starters: ['MSFT'], hero: 'MSFT' },
    ],
  };
  const done = withPending(save);
  assert.equal(done.pending, undefined);
  assert.deepEqual(rosterAt(['AAPL', 'XOM', 'JPM'], done.transactions ?? [], 1), ['MSFT', 'JPM']);
  assert.equal(done.trades?.length, 1);
  assert.deepEqual(done.lineups['1'], ['MSFT']);
  assert.equal(done.heroes?.['1'], 'MSFT');
});

test('public teams: edit week, a legal suggested roster and a ranked leaderboard', () => {
  assert.equal(publicEditWeek(phaseAt(new Date('2026-12-15T12:00:00Z'))), 202701);
  assert.equal(publicEditWeek(phaseAt(new Date('2026-06-10T12:00:00Z'))), weekKey(2026, phaseAt(new Date('2026-06-10T12:00:00Z')).kind === 'live' ? 24 : 23));
  const market = new SimulatedMarket('2026-06-10');
  const roster = suggestedRoster(market, 2026);
  assert.equal(roster.length, DEFAULT_SETTINGS.rosterSize);
  for (const [sector, n] of sectorCounts(roster)) assert.ok(n <= DEFAULT_SETTINGS.sectorCaps[sector]);
  const mine = { name: 'Mine', startWeek: weekKey(2026, 10), start: roster, lineups: {}, transactions: [] };
  const rows = leaderboard(market, 2026, new Date('2026-06-10T21:30:00Z'), mine);
  assert.equal(rows.length, 25);
  assert.ok(rows.every((r, i) => i === 0 || rows[i - 1].total >= r.total));
  const me = rows.find((r) => r.isUser)!;
  assert.ok(me.weeksPlayed > 0 && me.weeksPlayed < rows[0].weeksPlayed);
});

test('a public heads-up: the opponent shares no starters and the replay ends on the final score', () => {
  const market = new SimulatedMarket('2026-12-11');
  const now = new Date('2026-12-15T12:00:00Z');
  const team = { name: 'Mine', startWeek: weekKey(2027, 1), start: suggestedRoster(market, 2027), lineups: {}, transactions: [] };
  const key = lastFinishedWeek(now);
  assert.equal(key, weekKey(2026, 47));
  const m = publicMatch(market, team, key, now)!;
  assert.equal(m.status, 'final');
  assert.equal(m.opponent.starters.length, DEFAULT_SETTINGS.starters);
  assert.ok(m.opponent.starters.every((s) => !m.me.starters.includes(s)));
  for (const [sector, n] of sectorCounts(m.opponent.starters)) assert.ok(n <= DEFAULT_SETTINGS.sectorCaps[sector]);
  const daily = matchDaily(market, m);
  assert.equal(daily.me.length, m.week.days.length);
  assert.ok(Math.abs(daily.me[daily.me.length - 1] - m.me.score.total!) < 1e-9);
  assert.ok(m.outcome);
});

test('starting spots by sector limit which stocks can start', () => {
  const caps = starterCaps(DEFAULT_SETTINGS);
  assert.equal(caps['Information Technology'], 2);
  assert.equal(caps.Energy, 1);
  for (const s of Object.keys(caps) as Array<keyof typeof caps>) assert.ok(caps[s] <= DEFAULT_SETTINGS.sectorCaps[s]);
  // Two Tech starters fill Tech: a third Tech stock can only come in for a Tech starter.
  const starters = ['AAPL', 'MSFT', 'JPM', 'XOM'];
  assert.equal(canSwapStarter('JPM', 'NVDA', starters, caps), false);
  assert.equal(canSwapStarter('AAPL', 'NVDA', starters, caps), true);
  // Health Care has a free spot, so any starter can make way for a Health Care stock.
  assert.equal(canSwapStarter('XOM', 'LLY', starters, caps), true);
  // Energy is full with XOM: CVX only for XOM.
  assert.equal(canSwapStarter('JPM', 'CVX', starters, caps), false);
  assert.equal(canSwapStarter('XOM', 'CVX', starters, caps), true);
});

test('dropping a stock on another switches them within the starting spots', () => {
  const caps = starterCaps(DEFAULT_SETTINGS);
  const starters = ['AAPL', 'MSFT', 'JPM', 'XOM'];
  // Two starters switch order.
  assert.deepEqual(dropInLineup(starters, 'XOM', 'AAPL', caps), { kind: 'reorder', starters: ['XOM', 'MSFT', 'JPM', 'AAPL'] });
  // A bench stock takes a starter's place, from either side of the drag.
  assert.deepEqual(dropInLineup(starters, 'NVDA', 'MSFT', caps), { kind: 'swap', starters: ['AAPL', 'NVDA', 'JPM', 'XOM'] });
  assert.deepEqual(dropInLineup(starters, 'MSFT', 'NVDA', caps), { kind: 'swap', starters: ['AAPL', 'NVDA', 'JPM', 'XOM'] });
  assert.deepEqual(dropInLineup(starters, 'LLY', 'XOM', caps), { kind: 'swap', starters: ['AAPL', 'MSFT', 'JPM', 'LLY'] });
  // Tech is full, so NVDA can't come in for JPM.
  assert.deepEqual(dropInLineup(starters, 'NVDA', 'JPM', caps), { kind: 'full', incoming: 'NVDA', sector: 'Information Technology' });
  assert.deepEqual(dropInLineup(starters, 'JPM', 'NVDA', caps), { kind: 'full', incoming: 'NVDA', sector: 'Information Technology' });
  // Bench on bench, or a stock on itself, does nothing.
  assert.deepEqual(dropInLineup(starters, 'NVDA', 'LLY', caps), { kind: 'none' });
  assert.deepEqual(dropInLineup(starters, 'AAPL', 'AAPL', caps), { kind: 'none' });
});

test('default lineups keep to the starting spots, and always fill', () => {
  const caps = starterCaps(DEFAULT_SETTINGS);
  const roster = ['AAPL', 'MSFT', 'NVDA', 'JPM', 'XOM'];
  assert.deepEqual(defaultStarters(roster, 4, caps), ['AAPL', 'MSFT', 'JPM', 'XOM']);
  assert.deepEqual(defaultStarters(['AAPL', 'MSFT', 'NVDA'], 3, caps), ['AAPL', 'MSFT', 'NVDA']);
});

test('a head-to-head pairs starters sector by sector, best against best', () => {
  const part = (symbol: string, total: number | null) => ({
    symbol,
    points: total === null ? null : { symbol, ret: 0, fromReturn: total, sectorBonus: 0, overallBonus: 0, total, overallRank: 1, sectorRank: 1 },
  });
  const tech = ['AAPL', 'MSFT', 'NVDA'].filter((s) => getStock(s).sector === 'Information Technology');
  assert.equal(tech.length, 3);
  const energy = 'XOM';
  assert.equal(getStock(energy).sector, 'Energy');
  const rows = pairBySector([part(tech[0], 1), part(tech[1], 5), part(energy, 2)], [part(tech[2], 3)]);
  assert.deepEqual(
    rows.map((r) => [r.sector, r.left?.symbol, r.right?.symbol]),
    [
      ['Information Technology', tech[1], tech[2]],
      ['Information Technology', tech[0], undefined],
      ['Energy', energy, undefined],
    ],
  );
});

test('grades: risk measures grade calm high, sector edge ranks within the sector', () => {
  const m = (symbol: string, sector: string, edge: number, volatility: number, drawdown: number): StockMetrics => ({ symbol, sector, edge, volatility, drawdown });
  const g = gradeUniverse([
    m('A', 'Tech', 0.01, 0.05, -0.12),
    m('B', 'Tech', 0.005, 0.02, -0.03),
    m('C', 'Energy', -0.002, 0.03, -0.06),
    m('D', 'Energy', -0.004, 0.04, -0.08),
  ]);
  assert.equal(g.get('A')!.edge, 'A+');
  assert.equal(g.get('D')!.edge, 'F');
  // Least volatile and smallest worst week get the top grade.
  assert.equal(g.get('B')!.volatility, 'A+');
  assert.equal(g.get('A')!.volatility, 'F');
  assert.equal(g.get('B')!.drawdown, 'A+');
  assert.equal(g.get('A')!.drawdown, 'F');
  // C trails the index but leads its sector.
  assert.equal(g.get('C')!.sectorEdge, 'A+');
  assert.equal(g.get('D')!.sectorEdge, 'F');
  assert.equal(g.get('B')!.sectorEdge, 'F');
});

test('playoff brackets keep the top two seeds apart until the final', () => {
  assert.deepEqual(bracketSeeds(2), [0, 1]);
  assert.deepEqual(bracketSeeds(4), [0, 3, 1, 2]);
  assert.deepEqual(bracketSeeds(8), [0, 7, 3, 4, 1, 6, 2, 5]);
  assert.equal(playoffWeeks({ playoffTeams: 8 }), 3);
});

test('a ten-month league starts in the first week of February', () => {
  const mondays = seasonWeeks(2027).map((w) => w.monday);
  assert.equal(firstLeagueWeek('fullYear', mondays), 1);
  const first = firstLeagueWeek('tenMonths', mondays);
  assert.equal(mondays[first - 1], '2027-02-01');
});

test('two seasons a year: January to May and July to November', () => {
  const spring = splitSeason(2027, 1);
  const autumn = splitSeason(2027, 2);
  const a = seasonWeeks(spring);
  const b = seasonWeeks(autumn);
  assert.equal(a[0].monday, '2027-01-04');
  assert.equal(a[a.length - 1].friday, '2027-05-28');
  assert.equal(b[0].monday, '2027-07-05');
  assert.equal(b[b.length - 1].friday, seasonWeeks(2027).at(-1)!.friday);
  assert.ok(a.every((w) => w.season === spring) && b.every((w) => w.season === autumn));
  assert.equal(seasonYear(autumn), 2027);
  assert.equal(seasonLabel(spring), 'Jan–May 2027');
  assert.equal(seasonLabel(autumn), 'Jul–Nov 2027');
  assert.equal(seasonLabel(2027), '2027');
  assert.equal(nextSeasonOf(spring), autumn);
  assert.equal(nextSeasonOf(autumn), splitSeason(2028, 1));
  assert.equal(previousSeasonOf(spring), splitSeason(2026, 2));
  assert.equal(nextSeasonOf(2027), 2028);
});

test('a two-season league redrafts in June and December', () => {
  const june = splitPhaseAt(new Date('2027-06-15T12:00:00Z'));
  assert.equal(june.kind, 'offseason');
  assert.equal(june.kind === 'offseason' && june.nextSeason, splitSeason(2027, 2));
  assert.equal(june.kind === 'offseason' && june.firstLock.getTime(), seasonWeeks(splitSeason(2027, 2))[0].lockAt.getTime());
  const december = splitPhaseAt(new Date('2027-12-10T12:00:00Z'));
  assert.equal(december.kind === 'offseason' && december.nextSeason, splitSeason(2028, 1));
  const march = splitPhaseAt(new Date('2027-03-10T12:00:00Z'));
  assert.equal(march.kind !== 'offseason' && march.season, splitSeason(2027, 1));
  const september = leaguePhaseAt('twoSeasons', new Date('2027-09-15T12:00:00Z'));
  assert.equal(september.kind !== 'offseason' && september.season, splitSeason(2027, 2));
  assert.equal(nextDraftSeason(september), splitSeason(2028, 1));
  // Other formats keep the calendar year, with June in season.
  assert.equal(leaguePhaseAt('fullYear', new Date('2027-06-15T12:00:00Z')).kind === 'offseason', false);
});

test('the June draft ranks on January to May, the December one on the year before', () => {
  assert.equal(boardSeasonOf(splitSeason(2026, 2)), splitSeason(2026, 1));
  assert.equal(boardSeasonOf(splitSeason(2027, 1)), 2026);
  assert.equal(boardSeasonOf(2027), 2026);
  assert.equal(boardSeasonLabel(splitSeason(2026, 2)), 'Jan–May 2026');
  const market = new SimulatedMarket('2026-06-12');
  const june = draftBoard(market, splitSeason(2026, 2));
  const december = draftBoard(market, splitSeason(2026, 1));
  assert.equal(june.length, december.length);
  assert.ok(june.some((r) => r.avgPoints !== 0));
  assert.notDeepEqual(june.slice(0, 10).map((r) => r.symbol), december.slice(0, 10).map((r) => r.symbol));
});

test('each half of a two-season league has its own playoffs', () => {
  const league = makeLeague({ name: 'Halves', teamCount: 4, format: 'twoSeasons', playoffTeams: 2 }, 'halves', 'My Team');
  const now = new Date('2026-12-15T12:00:00Z');
  const market = new SimulatedMarket(lastClosedTradingDay(now));
  for (const half of [1, 2] as const) {
    const season = splitSeason(2026, half);
    const ctx = seasonContext(league, season, splitPhaseAt(now), EMPTY_SEASON, market);
    assert.equal(ctx.firstWeek, 1);
    assert.equal(ctx.regularWeeks, ctx.weeks.length - 1);
    assert.deepEqual(weekMatchups(ctx, ctx.weeks.length, now).map((m) => m.kind), ['final']);
    const games = standings(ctx, now).reduce((n, r) => n + r.wins + r.losses + r.ties, 0);
    assert.equal(games, ctx.regularWeeks * 4);
  }
});

test('league score weighs wins and average points', () => {
  assert.equal(leagueScore(30, 0, 10, DEFAULT_SCORING), 20);
  assert.equal(leagueScore(30, 0, 10, { ...DEFAULT_SCORING, winWeight: 1 }), 30);
});

test('gearing doubles the points from return, not the bonuses', () => {
  const market = new SimulatedMarket('2026-06-12');
  const board = weekBoard(market, seasonWeeks(2026)[22].days);
  const symbol = [...board.returns.keys()][0];
  const plain = stockPoints(board, symbol, DEFAULT_SCORING)!;
  const geared = stockPoints(board, symbol, { ...DEFAULT_SCORING, gearing: 2 })!;
  assert.ok(Math.abs(geared.fromReturn - 2 * plain.fromReturn) < 1e-9);
  assert.equal(geared.sectorBonus, plain.sectorBonus);
});

test('a created eight-team, ten-month league plays quarterfinals, semifinals and a final', () => {
  const league = makeLeague({ name: 'Test League', teamCount: 8, format: 'tenMonths', playoffTeams: 8 }, 'test-league', 'My Team');
  assert.equal(league.teams.length, 8);
  assert.equal(league.teams[0].name, 'My Team');
  const now = new Date('2026-12-15T12:00:00Z');
  const market = new SimulatedMarket(lastClosedTradingDay(now));
  const ctx = seasonContext(league, 2026, phaseAt(now), EMPTY_SEASON, market);
  assert.ok(ctx.firstWeek > 1);
  assert.equal(weekMatchups(ctx, ctx.firstWeek - 1, now).length, 0);
  const table = standings(ctx, now);
  const games = table.reduce((n, r) => n + r.wins + r.losses + r.ties, 0);
  assert.equal(games, (ctx.regularWeeks - ctx.firstWeek + 1) * 8);
  const quarters = weekMatchups(ctx, ctx.regularWeeks + 1, now);
  assert.deepEqual(quarters.map((m) => m.kind), ['quarterfinal', 'quarterfinal', 'quarterfinal', 'quarterfinal']);
  assert.equal(weekMatchups(ctx, ctx.regularWeeks + 2, now).length, 2);
  const last = weekMatchups(ctx, ctx.weeks.length, now);
  assert.deepEqual(last.map((m) => m.kind), ['final', 'third']);
});

test('the hero is the latest pick while it starts, else the first starter', () => {
  const starters = ['AAPL', 'JPM', 'XOM'];
  assert.equal(heroFor(starters, undefined, 5), 'AAPL');
  assert.equal(heroFor(starters, { '3': 'JPM' }, 5), 'JPM');
  assert.equal(heroFor(starters, { '3': 'JPM', '6': 'XOM' }, 5), 'JPM');
  assert.equal(heroFor(starters, { '3': 'MSFT' }, 5), 'AAPL');
});

test('the hero counts its multiplier, losses too', () => {
  const market = new SimulatedMarket('2026-12-01');
  const week = seasonWeeks(2026)[10];
  const starters = ['AAPL', 'JPM', 'XOM'];
  const plain = lineupPoints(market, starters, week.days, DEFAULT_SCORING);
  const withHero = lineupPoints(market, starters, week.days, DEFAULT_SCORING, 'JPM');
  const jpm = plain.parts.find((p) => p.symbol === 'JPM')!.points!.total;
  assert.ok(Math.abs(withHero.total! - plain.total! - jpm) < 1e-9);
  assert.ok(withHero.parts.find((p) => p.symbol === 'JPM')!.hero);
  const triple = lineupPoints(market, starters, week.days, { ...DEFAULT_SCORING, heroMultiplier: 3 }, 'JPM');
  assert.ok(Math.abs(triple.total! - plain.total! - 2 * jpm) < 1e-9);
});

test('lineups over a sector limit are flagged', () => {
  const roster = ['AAPL', 'MSFT', 'NVDA', 'ORCL', 'JPM'];
  const problems = lineupProblems(roster, ['AAPL', 'MSFT', 'NVDA', 'JPM'], DEFAULT_SETTINGS);
  assert.deepEqual(
    problems.map((p) => [p.kind, p.sector, p.count, p.cap]),
    [
      ['team', 'Information Technology', 4, 3],
      ['starting', 'Information Technology', 3, 2],
    ],
  );
  assert.deepEqual(lineupProblems(['AAPL', 'JPM'], ['AAPL', 'JPM'], DEFAULT_SETTINGS), []);
});

test('a trade swaps one stock each way from its week, within both teams’ sector caps', () => {
  const now = new Date('2026-12-15T12:00:00Z');
  const market = new SimulatedMarket(lastClosedTradingDay(now));
  const base = seasonContext(DEMO_LEAGUE, 2026, phaseAt(now), EMPTY_SEASON, market);
  const mine = base.draftRosters.get('you')!;
  const theirs = base.draftRosters.get('maya')!;
  // A same-sector pair always fits both rosters.
  const give = mine.find((s) => theirs.some((t) => getStock(t).sector === getStock(s).sector))!;
  const get = theirs.find((t) => getStock(t).sector === getStock(give).sector)!;
  assert.deepEqual(checkTrade(give, get, mine, theirs, DEFAULT_SETTINGS), { ok: true });
  assert.equal(checkTrade(get, give, mine, theirs, DEFAULT_SETTINGS).ok, false);

  const trade = { week: 5, team: 'maya', give, get, at: 0 };
  const save = { ...EMPTY_SEASON, trades: [trade], transactions: [{ week: 5, drop: give, add: get, at: 0 }] };
  const ctx = seasonContext(DEMO_LEAGUE, 2026, phaseAt(now), save, market);
  assert.ok(rosterFor(ctx, 'you', 4).includes(give));
  assert.ok(rosterFor(ctx, 'you', 5).includes(get));
  assert.ok(rosterFor(ctx, 'maya', 4).includes(get));
  assert.ok(rosterFor(ctx, 'maya', 5).includes(give));
  assert.equal(ownersAt(ctx, 5).get(get), 'you');
  assert.equal(ownersAt(ctx, 5).get(give), 'maya');
  assert.deepEqual(tradesFor([trade], 'jonas'), []);
});

test('a trade can move several stocks each way, within both teams’ roster size and sector caps', () => {
  const mine = ['AAPL', 'MSFT', 'JPM', 'XOM'];
  const theirs = ['NVDA', 'CVX', 'BAC'];
  const rules = { ...DEFAULT_SETTINGS, rosterSize: 4 };
  // Two for one: they go to 4, I go to 3.
  assert.deepEqual(checkTrade(['JPM', 'XOM'], ['CVX'], mine, theirs, rules), { ok: true });
  assert.deepEqual(afterTrade(mine, ['JPM', 'XOM'], ['CVX']), ['AAPL', 'MSFT', 'CVX']);
  // One for two would put me over 4 stocks.
  assert.equal(checkTrade(['XOM'], ['CVX', 'BAC'], mine, theirs, rules).ok, false);
  assert.equal(checkTrade([], ['CVX'], mine, theirs, rules).ok, false);
  assert.equal(checkTrade(joinStocks(['JPM', 'XOM']), 'CVX', mine, theirs, rules).ok, true);
  assert.equal(stockList('JPM,XOM,AAPL'), 'JPM, XOM and AAPL');
  // Sales come before buys, so the roster never runs over.
  assert.deepEqual(tradeMoves('XOM', 'CVX,BAC', 3, 1).map((t) => [t.drop, t.add]), [['XOM', 'CVX'], [undefined, 'BAC']]);
  assert.deepEqual(tradeMoves('JPM,XOM', 'CVX', 3, 1).map((t) => [t.drop, t.add]), [['JPM', 'CVX'], ['XOM', undefined]]);
  assert.deepEqual(rosterAt(mine, tradeMoves('JPM,XOM', 'CVX', 3, 1), 3), ['AAPL', 'MSFT', 'CVX']);
  assert.deepEqual(rosterAt(theirs, tradesFor([{ week: 3, team: 't', give: 'JPM,XOM', get: 'CVX', at: 1 }], 't'), 3), ['NVDA', 'JPM', 'BAC', 'XOM']);
  // Starters traded away leave; stocks that come in start in their place where a spot allows.
  const caps = starterCaps(DEFAULT_SETTINGS);
  assert.deepEqual(lineupAfterTrade(['AAPL', 'JPM', 'XOM'], ['JPM', 'XOM'], ['CVX'], 3, caps), ['AAPL', 'CVX']);
  assert.deepEqual(lineupAfterTrade(['AAPL', 'JPM'], ['MSFT'], ['CVX'], 3, caps), ['AAPL', 'JPM']);
});

test('the game week turns over at the Sunday lock, 23:59 CET', () => {
  assert.equal(gameWeekMonday(new Date('2026-12-16T19:00:00Z')), '2026-12-14');
  // Sunday 13 Dec, 23:58 CET is still the week before; 23:59 starts the next.
  assert.equal(gameWeekMonday(new Date('2026-12-13T22:58:00Z')), '2026-12-07');
  assert.equal(gameWeekMonday(new Date('2026-12-13T22:59:00Z')), '2026-12-14');
  assert.equal(gameWeekMonday(new Date('2026-12-20T23:30:00Z')), '2026-12-21');
  // A practice can run up to the 2027 Week 1 lock, but never in the season.
  const mondayAt = (iso: string) => practiceMondayNow(phaseAt(new Date(iso)), new Date(iso));
  assert.equal(mondayAt('2026-12-16T19:00:00Z'), '2026-12-14');
  assert.equal(mondayAt('2027-01-02T12:00:00Z'), '2026-12-28');
  assert.equal(mondayAt('2027-01-05T12:00:00Z'), undefined);
  assert.equal(mondayAt('2026-06-10T12:00:00Z'), undefined);
});

test('a practice week plays a drafted league\'s first matchups on December prices', () => {
  const league = makeLeague({ name: 'Ballers', teamCount: 10, format: 'fullYear', playoffTeams: 4 }, 'ballers', 'My Team', 2027);
  const draftMarket = new SimulatedMarket('2026-12-11');
  const save = { ...EMPTY_SEASON, picks: completeDraft(league, 2027, draftMarket, []) };
  const at = (iso: string) => {
    const now = new Date(iso);
    const market = new SimulatedMarket(lastClosedTradingDay(now));
    const phase = phaseAt(now);
    const practice = practiceFor(league, 2027, phase, now);
    const ctx = practice ? seasonContext(league, 2027, practice.phase, save, market, practice.week) : seasonContext(league, 2027, phase, save, market);
    return { now, practice, ctx, m: matchupFor(ctx, 'you', 1, now) };
  };

  // The week before is a December week too.
  assert.equal(at('2026-12-13T12:00:00Z').practice?.week.monday, '2026-12-07');

  const live = at('2026-12-16T19:00:00Z');
  assert.ok(live.practice);
  assert.equal(live.practice.phase.kind, 'live');
  assert.deepEqual(live.practice.week.days, ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18']);
  assert.equal(live.ctx.weeks[0].monday, '2026-12-14');
  assert.equal(live.ctx.weeks[1].monday, seasonWeeks(2027)[1].monday);
  assert.equal(live.m?.status, 'live');
  assert.notEqual(live.m?.home.score.total, null);
  assert.equal(editableWeek(live.ctx, live.practice.phase), undefined);

  // Over the weekend the result is final and in the table.
  const done = at('2026-12-19T12:00:00Z');
  assert.equal(done.practice?.phase.kind, 'offseason');
  assert.equal(done.m?.status, 'final');
  const played = standings(done.ctx, done.now).reduce((n, r) => n + r.wins + r.losses + r.ties, 0);
  assert.equal(played, league.teams.length);

  // Lineups open again for the next December week once New York closes on Friday.
  assert.equal(editableWeek(done.ctx, done.practice!.phase), 1);
  const next = at('2026-12-21T12:00:00Z');
  assert.equal(next.practice?.week.monday, '2026-12-21');
  assert.deepEqual(next.practice?.week.days, ['2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24']);

  // From the season's first lock, Week 1 is played on its real dates.
  const season = at('2027-01-04T12:00:00Z');
  assert.equal(season.practice, undefined);
  assert.equal(season.ctx.weeks[0].monday, '2027-01-04');
});

test('a draft time must be ahead and finish before Week 1 locks', () => {
  const now = Date.UTC(2026, 11, 16, 12);
  const lock = Date.UTC(2027, 0, 3, 22, 59);
  const length = draftLengthMs(DEFAULT_SETTINGS);
  assert.equal(length, 10 * 14 * 60 * 1000);
  assert.ok(draftTimeProblem(now - 1, now, lock, DEFAULT_SETTINGS));
  assert.equal(draftTimeProblem(now + 3600_000, now, lock, DEFAULT_SETTINGS), undefined);
  assert.equal(draftTimeProblem(lock - length, now, lock, DEFAULT_SETTINGS), undefined);
  assert.ok(draftTimeProblem(lock - length + 1, now, lock, DEFAULT_SETTINGS));
});

test('admin edits rename, reschedule, share admin rights and open removed spots', () => {
  const league = makeLeague({ name: 'Ballers', teamCount: 4, format: 'fullYear', playoffTeams: 2 }, 'ballers', 'Bull Run');
  const other = league.teams[1];
  assert.ok(isAdmin(league));
  const edited = applyEdits(league, {
    name: 'Ballers FC',
    adminTeamIds: toggleAdmin(league, other.id),
    draftAt: 123,
    pickSeconds: 30,
    joinPolicy: 'open',
  });
  assert.equal(edited.name, 'Ballers FC');
  assert.deepEqual(edited.adminTeamIds, ['you', other.id]);
  assert.equal(edited.settings.draftAt, 123);
  assert.equal(edited.settings.pickSeconds, 30);
  assert.equal(edited.settings.joinPolicy, 'open');
  assert.equal(applyEdits(league, { draftAt: 5 }).settings.draftAt, 5);
  assert.equal(applyEdits(applyEdits(league, { draftAt: 5 }), { draftAt: null }).settings.draftAt, undefined);

  // The last admin keeps their rights.
  assert.deepEqual(toggleAdmin(league, 'you'), ['you']);

  // A removed team's spot stays in the schedule, open, and loses admin rights.
  const removed = applyEdits(edited, { removed: [other.id], adminTeamIds: edited.adminTeamIds });
  assert.equal(removed.teams.length, league.teams.length);
  assert.equal(removed.teams[1].name, OPEN_SPOT);
  assert.deepEqual(removed.adminTeamIds, ['you']);
  assert.ok(removeProblem(removed, other.id));
  assert.ok(removeProblem(removed, 'you'));
  assert.equal(removeProblem(removed, league.teams[2].id), undefined);
});

test('league invite codes are stable and the demo league keeps DEMO', () => {
  assert.equal(leagueInviteCode(DEMO_LEAGUE), 'DEMO');
  const a = makeLeague({ name: 'A', teamCount: 4, format: 'fullYear', playoffTeams: 2 }, 'league-a', 'X');
  assert.equal(leagueInviteCode(a), leagueInviteCode(a));
  assert.match(leagueInviteCode(a), /^[A-Z0-9]{6}$/);
});

test('bench points pair the best bench stocks with the worst starters', () => {
  assert.equal(benchPointsIn([5, 1, -2], [4, 0, -5]), 6);
  assert.equal(benchPointsIn([5, 1, -2], [4, 3, -5]), 6 + 2);
  assert.equal(benchPointsIn([3, 4], [1, 2]), 0);
  assert.equal(benchPointsIn([1], []), 0);
});

test('insight ranges count back from the last played week', () => {
  assert.deepEqual(rangeWeeks([1, 2, 3, 4, 5, 6], 'week'), [6]);
  assert.deepEqual(rangeWeeks([1, 2, 3, 4, 5, 6], 'month'), [3, 4, 5, 6]);
  assert.deepEqual(rangeWeeks([1, 2], 'month'), [1, 2]);
  assert.deepEqual(rangeWeeks([], 'season'), []);
});

test('the draft room opens ten minutes before the draft, or now without a time', () => {
  assert.equal(draftRoomOpensAt(undefined), undefined);
  assert.equal(draftRoomOpensAt(1_000_000), 1_000_000 - DRAFT_ROOM_OPENS_MS);
});

test('league insights and awards agree with the standings', () => {
  const now = new Date('2026-06-13T12:00:00Z');
  const market = new SimulatedMarket(lastClosedTradingDay(now));
  const ctx = seasonContext(DEMO_LEAGUE, 2026, phaseAt(now), EMPTY_SEASON, market);
  const insights = teamInsights(ctx, now);
  const table = standings(ctx, now);
  assert.equal(insights.length, DEMO_LEAGUE.teams.length);
  const played = playedWeeks(ctx, now);
  assert.ok(played.length > 10);
  for (const t of insights) {
    assert.equal(t.weeks, played.length);
    assert.ok(t.best!.total >= t.averagePoints - 0.01 && t.worst!.total <= t.averagePoints + 0.01);
    assert.ok(t.benchPoints >= 0);
    const row = table.find((r) => r.teamId === t.teamId)!;
    assert.ok(Math.abs(row.averagePoints - t.averagePoints) < 0.01, 'no playoffs yet, so averages match the table');
  }
  const awards = seasonAwards(insights);
  const top = Math.max(...insights.map((t) => t.best!.total));
  const bottom = Math.min(...insights.map((t) => t.worst!.total));
  assert.equal(awards.find((a) => a.key === 'earner')!.value, top);
  assert.equal(awards.find((a) => a.key === 'broke')!.value, bottom);
  assert.equal(awards.find((a) => a.key === 'trader')!.teamId, undefined, 'nobody traded');

  for (const range of ['week', 'month', 'season'] as const) {
    const r = stockRanking(ctx, now, range);
    assert.equal(r.top.length, 3);
    assert.equal(r.bottom.length, 3);
    assert.ok(r.top[2].points >= r.bottom[0].points);
    const owners = ownersAt(ctx, r.to!);
    for (const s of [...r.top, ...r.bottom]) assert.equal(owners.get(s.symbol), s.owner, `${s.symbol} is owned by ${s.owner}`);
  }
});

test('trade offers lapse at the next lock by default, or after the days an admin sets', () => {
  const made = Date.UTC(2027, 0, 12, 9);
  const lock = Date.UTC(2027, 0, 17, 22, 59);
  assert.equal(tradeOfferExpiresAt(made, lock), lock);
  assert.equal(tradeOfferExpiresAt(made, lock, 'lock'), lock);
  assert.equal(tradeOfferExpiresAt(made, lock, '1d'), made + 86_400_000);
  assert.equal(tradeOfferExpiresAt(made, lock, '7d'), made + 7 * 86_400_000);
  const edited = applyEdits(DEMO_LEAGUE, { tradeExpiry: '3d' });
  assert.equal(edited.settings.tradeExpiry, '3d');
  assert.equal(DEMO_LEAGUE.settings.tradeExpiry, undefined);
});

test('lineup reminders go out when a check fails, and always before Week 1', () => {
  const rules = { ...DEFAULT_SETTINGS, starters: DEFAULT_SETTINGS.starters };
  const caps = starterCaps(rules);
  const roster = suggestedRoster(new SimulatedMarket('2026-06-10'), 2026);
  assert.deepEqual(lineupProblems(roster, [], rules), []);
  const starters = defaultStarters(roster, rules.starters, caps);
  assert.equal(starters.length, rules.starters);

  const unstarred = lineupChecks(roster, starters, undefined, 3, rules);
  assert.equal(unstarred.noHero, true);
  assert.equal(shouldRemind(unstarred, 3), true);

  const hero = starters[2];
  const set = lineupChecks(roster, starters, { 2: hero }, 3, rules);
  assert.deepEqual(set, { noHero: false, emptySpots: 0, canFill: [], overSpots: [] });
  assert.equal(shouldRemind(set, 3), false);
  assert.equal(shouldRemind(set, 1), true);

  // A star on a stock that no longer starts doesn't count.
  const benched = roster.find((s) => !starters.includes(s))!;
  assert.equal(lineupChecks(roster, starters, { 3: benched }, 3, rules).noHero, true);
  // A star for a later week doesn't count yet.
  assert.equal(lineupChecks(roster, starters, { 4: hero }, 3, rules).noHero, true);

  const short = lineupChecks(roster, starters.slice(1), { 1: hero }, 3, rules);
  assert.equal(short.emptySpots, 1);
  assert.ok(short.canFill.length > 0);
  assert.ok(short.canFill.every((s) => !starters.slice(1).includes(s)));
  assert.equal(shouldRemind(short, 3), true);
});

test('projections: mean and two standard deviations, and a win chance from the difference', () => {
  const p = projectMatch([10, 20, 30, 40], [0, 10, 20, 30]);
  assert.equal(p.mine.mean, 25);
  assert.ok(Math.abs(p.mine.high - p.mine.mean - 2 * 12.909944) < 1e-4);
  // The first lineup beat the second by 10 every week: it is all but certain to again.
  assert.equal(p.winChance, 1);
  const even = projectMatch([5, -5, 5, -5], [-5, 5, -5, 5]);
  assert.ok(Math.abs(even.winChance - 0.5) < 1e-9);
  assert.ok(Math.abs(normalCdf(1.96) - 0.975) < 1e-3);
  // Half the week played with a 10 point lead on an even history: likely, not certain.
  const live = projectMatch([5, -5, 5, -5], [-5, 5, -5, 5], { mine: 10, theirs: 0, left: 0.5 });
  assert.equal(live.mine.mean, 10);
  assert.ok(live.winChance > 0.8 && live.winChance < 1);
  // Nothing left to play: the leader wins.
  assert.equal(projectMatch([1, 2], [2, 1], { mine: 3, theirs: 4, left: 0 }).winChance, 0);
  assert.equal(winPercent(0.999, false), 99);
});

test('projections look back on complete weeks before the game', () => {
  const market = new SimulatedMarket('2026-12-16');
  const weeks = weeksBefore(market, '2026-12-14');
  assert.equal(weeks.length, 52);
  assert.ok(weeks.every((w) => w.friday < '2026-12-14'));
  const history = lineupHistory(market, { starters: ['AAPL', 'MSFT'], hero: 'AAPL' }, weeks, DEFAULT_SCORING);
  assert.equal(history.length, 52);
  assert.ok(history.some((v) => v !== 0));
});

test('badges: every team can earn each one again, and each matches its rule', () => {
  const now = new Date('2026-09-12T12:00:00Z');
  const market = new SimulatedMarket(lastClosedTradingDay(now));
  const ctx = seasonContext(DEMO_LEAGUE, 2026, phaseAt(now), EMPTY_SEASON, market);
  const earned = earnedBadges(ctx, now);
  assert.ok(earned.length > 50);
  assert.ok(earned.every((b) => ctx.weeks[b.week - 1].endAt <= now), 'only final weeks');
  const byWeek = (team: string) =>
    ctx.weeks
      .filter((w) => w.endAt <= now)
      .map((w) => matchupFor(ctx, team, w.week, now))
      .filter((m) => m !== undefined)
      .map((m) => {
        const mine = m.home.teamId === team ? m.home : m.away;
        const theirs = m.home.teamId === team ? m.away : m.home;
        return { week: m.week, o: outcome(mine.score.total!, theirs.score.total!), margin: mine.score.total! - theirs.score.total! };
      });
  for (const t of DEMO_LEAGUE.teams) {
    const games = byWeek(t.id);
    for (const b of earned.filter((x) => x.teamId === t.id)) {
      const i = games.findIndex((g) => g.week === b.week);
      if (b.key === 'hotStreak' || b.key === 'iceCold') {
        const want = b.key === 'hotStreak' ? 'win' : 'loss';
        assert.ok((BADGE_RULES.streaks as readonly number[]).includes(b.value!));
        for (let k = 0; k < b.value!; k++) assert.equal(games[i - k].o, want);
        assert.notEqual(games[i - b.value!]?.o, want, 'the streak starts there');
      }
      if (b.key === 'photoFinish') assert.ok(games[i].o === 'win' && games[i].margin < BADGE_RULES.photoFinish);
      if (b.key === 'marginCall') assert.ok(games[i].o === 'loss' && -games[i].margin >= BADGE_RULES.marginCall);
      if (b.key === 'comebackKid' || b.key === 'giantKiller') assert.equal(games[i].o, 'win');
      if (b.key === 'badBeat') assert.equal(games[i].o, 'loss');
    }
  }
  // At most one Icarus and one Phoenix a week, barring an exact tie.
  for (const key of ['icarus', 'phoenix'] as const) {
    const weeks = earned.filter((b) => b.key === key).map((b) => b.week);
    assert.equal(new Set(weeks).size, weeks.length);
    assert.ok(earned.filter((b) => b.key === key).every((b) => b.value! >= BADGE_RULES.swing));
  }
  // Repeatable: some badge goes to the same team more than once.
  const counts = badgeCounts(earned);
  assert.equal(counts.length, BADGES.length);
  assert.ok(counts.some((c) => c.teams.some((t) => t.count > 1)));
  assert.equal(
    counts.reduce((s, c) => s + c.total, 0),
    earned.length,
  );
});

test('badges: a two-season league earns them in each half', () => {
  const now = new Date('2026-09-12T12:00:00Z');
  const market = new SimulatedMarket(lastClosedTradingDay(now));
  const league = { ...DEMO_LEAGUE, settings: { ...DEMO_LEAGUE.settings, format: 'twoSeasons' as const } };
  const spring = seasonContext(league, splitSeason(2026, 1), leaguePhaseAt('twoSeasons', now), EMPTY_SEASON, market);
  const earned = earnedBadges(spring, now);
  assert.ok(earned.length > 10);
  assert.ok(earned.every((b) => b.week <= spring.weeks.length));
});

test('badges: John Cena needs a week far above the stock\'s usual', () => {
  const steady = Array.from({ length: 52 }, (_, i) => (i % 2 ? 0.01 : -0.01));
  assert.ok(beatsItsUsual(steady, 0.05));
  assert.ok(!beatsItsUsual(steady, 0.02));
  assert.ok(!beatsItsUsual(steady.slice(0, 10), 0.5), 'too little history');
});
