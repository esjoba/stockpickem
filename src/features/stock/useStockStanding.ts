/**
 * Where a stock stands for one of the user's teams: on it, open to buy, owned
 * by another team in the league, or out of reach while rosters are locked.
 * Also lists the stocks the team could give up for it within the sector limits.
 */
import { useMemo } from 'react';

import { getStock, type Sector } from '@/data/universe';
import { seasonLabel } from '@/domain/calendar';
import { sectorCounts, type RosterRules } from '@/domain/draft';
import { canSwapStarter, starterCaps, type LineupRules } from '@/domain/lineup';
import type { ScoringSettings } from '@/domain/points';
import { checkTrade, checkTransaction } from '@/domain/roster';
import { useGameClock } from '@/game/clock';
import { teamById, userTeam, type Team } from '@/game/league';
import { PUBLIC_TEAM, useMyTeams, type MyTeam } from '@/game/myTeams';
import { PUBLIC_RULES, PUBLIC_SCORING, publicEditWeek, publicHero, publicRoster, publicStarters } from '@/game/publicGame';
import { editableWeek, heroOf, ownersAt, rosterFor, rosterWeek, startersFor } from '@/game/season';
import { useLeague } from '@/game/useLeague';
import { seasonKey, useAppState, type PendingOrder } from '@/state/store';

/** The team's side of a possible move, for the week it can still change. */
export interface TeamSetup {
  team: MyTeam;
  week: number;
  season: number;
  roster: string[];
  starters: string[];
  hero: string | undefined;
  rules: LineupRules & RosterRules;
  scoring: ScoringSettings;
  leagueId?: string;
  /**
   * The league is playing a December week now: changes are orders that go
   * through when it ends, and the rest of the setup already counts them.
   */
  pending: boolean;
  /** Orders waiting for the week under way, as placed. */
  orders: PendingOrder[];
}

export type StockStanding =
  /** The user has no team yet. */
  | { kind: 'noTeam' }
  /** A league draft is still to come or running: the draft screen handles it. */
  | { kind: 'drafting'; text: string }
  /** Rosters can't change now, for `reason`. `owner` is set when another team holds it. */
  | { kind: 'locked'; team: MyTeam; owner?: Team; mine: boolean; reason: string }
  | { kind: 'mine'; setup: TeamSetup; starter: boolean }
  /**
   * Free to add. `free` when the roster has an open spot it fits in; else
   * `give` lists the stocks that could make way for it.
   */
  | { kind: 'open'; setup: TeamSetup; free: boolean; give: string[]; fullSector?: Sector }
  /** On another team in the league: `give` lists stocks a trade could offer. */
  | { kind: 'owned'; setup: TeamSetup; owner: Team; give: string[]; theirs: string[] };

/**
 * The team the stock page acts for: the league it was opened from when the user
 * plays in it, else the team picked in the team picker.
 */
export function useStockStanding(symbol: string, leagueParam?: string): StockStanding {
  const app = useAppState();
  const { teams, active } = useMyTeams();
  const fromLeague = leagueParam ? teams.find((t) => t.key === leagueParam) : undefined;
  const team = fromLeague ?? active;
  const view = useLeague(team?.leagueId ?? '');
  const { phase } = useGameClock();

  return useMemo<StockStanding>(() => {
    if (!team) return { kind: 'noTeam' };
    if (team.key === PUBLIC_TEAM) {
      const mine = app.publicTeam;
      if (!mine) return { kind: 'noTeam' };
      const week = publicEditWeek(phase);
      const setup: TeamSetup = {
        team,
        week,
        season: Math.floor(week / 100),
        roster: publicRoster(mine, week),
        starters: publicStarters(mine, week),
        hero: publicHero(mine, week),
        rules: PUBLIC_RULES,
        scoring: PUBLIC_SCORING,
        pending: false,
        orders: [],
      };
      return standingFor(symbol, setup, new Set());
    }
    if (!view) return { kind: 'noTeam' };
    if (view.openDraft && view.openDraft.status !== 'complete') {
      const pick = view.openDraft.picks.find((p) => p.symbol === symbol);
      return {
        kind: 'drafting',
        text: pick
          ? `Drafted by ${teamById(view.league, pick.teamId).name} with pick ${pick.overall}.`
          : `Still available in the ${seasonLabel(view.openDraft.season)} draft.`,
      };
    }
    // While a December week is played, orders are placed against the season as it will be once it ends.
    const { ctx, phase: at } = view.orders ?? view;
    const me = userTeam(view.league);
    const week = editableWeek(ctx, at);
    if (week === undefined) {
      const ownerId = ownersAt(ctx, rosterWeek(ctx, at)).get(symbol);
      return {
        kind: 'locked',
        team,
        mine: ownerId === me.id,
        owner: ownerId && ownerId !== me.id ? teamById(view.league, ownerId) : undefined,
        reason: at.kind === 'offseason' ? `Rosters open again after the ${seasonLabel(at.nextSeason)} draft.` : 'The season is in its last week. Rosters open again after the next draft.',
      };
    }
    const owners = ownersAt(ctx, week);
    const setup: TeamSetup = {
      team,
      week,
      season: ctx.season,
      roster: rosterFor(ctx, me.id, week),
      starters: startersFor(ctx, me.id, week),
      hero: heroOf(ctx, me.id, week),
      rules: view.league.settings,
      scoring: view.league.settings.scoring,
      leagueId: view.league.id,
      pending: !!view.orders,
      orders: view.orders ? (app.seasons[seasonKey(view.league.id, ctx.season)]?.pending ?? []) : [],
    };
    const ownerId = owners.get(symbol);
    if (ownerId && ownerId !== me.id) {
      const theirs = rosterFor(ctx, ownerId, week);
      const caps = starterCaps(setup.rules);
      const give = setup.roster.filter(
        (d) => checkTrade(d, symbol, setup.roster, theirs, setup.rules).ok && fitsLineup(d, symbol, setup.starters, caps),
      );
      return { kind: 'owned', setup, owner: teamById(view.league, ownerId), give, theirs };
    }
    const taken = new Set([...owners].filter(([, t]) => t !== me.id).map(([s]) => s));
    return standingFor(symbol, setup, taken);
  }, [team, app.publicTeam, app.seasons, view, phase, symbol]);
}

function standingFor(symbol: string, setup: TeamSetup, taken: ReadonlySet<string>): StockStanding {
  if (setup.roster.includes(symbol)) return { kind: 'mine', setup, starter: setup.starters.includes(symbol) };
  const caps = starterCaps(setup.rules);
  const give = setup.roster.filter(
    (d) => checkTransaction(d, symbol, setup.roster, taken, setup.rules).ok && fitsLineup(d, symbol, setup.starters, caps),
  );
  const sector = getStock(symbol).sector;
  const full = (sectorCounts(setup.roster).get(sector) ?? 0) >= setup.rules.sectorCaps[sector];
  const free = checkTransaction(undefined, symbol, setup.roster, taken, setup.rules).ok;
  return { kind: 'open', setup, free, give, fullSector: full ? sector : undefined };
}

/** A starter's replacement takes its place in the lineup, so it needs a starting spot too. */
function fitsLineup(drop: string, add: string, starters: readonly string[], caps: ReturnType<typeof starterCaps>): boolean {
  return !starters.includes(drop) || canSwapStarter(drop, add, starters, caps);
}
