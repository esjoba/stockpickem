/** League rules. One place, so the draft, lineups and screens agree. */

export interface LeagueSettings {
  teamCount: number;
  /** Stocks each team drafts. */
  rosterSize: number;
  /** Stocks that score each week. The rest sit on the bench. */
  starters: number;
  /** Most stocks a roster may hold from one GICS sector. */
  sectorCap: number;
  /** Teams that reach the playoffs at the end of November. */
  playoffTeams: number;
  /** Seconds a manager has to make a draft pick before autopick steps in. */
  pickSeconds: number;
}

export const DEFAULT_SETTINGS: LeagueSettings = {
  teamCount: 10,
  rosterSize: 14,
  starters: 10,
  sectorCap: 3,
  playoffTeams: 4,
  pickSeconds: 60,
};

/** Weeks of playoffs: a four-team bracket takes two. */
export function playoffWeeks(settings: LeagueSettings): number {
  return Math.ceil(Math.log2(settings.playoffTeams));
}
