/**
 * The teams the user manages: at most one public team, and one team in each
 * league they belong to. A team plays in one place only, since a league team
 * comes from that league's draft.
 */
import { useAppState } from '@/state/store';
import type { AvatarColor } from '@/design/tokens';

import { LEAGUES, userTeam } from './league';

export const PUBLIC_TEAM = 'public';

export interface MyTeam {
  /** 'public' or the league's id. */
  key: string;
  name: string;
  initials: string;
  color: AvatarColor;
  /** Where it plays: "Public leaderboard" or the league's name. */
  where: string;
  leagueId?: string;
}

export function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const letters = words.length > 1 ? words[0][0] + words[1][0] : (words[0] ?? '?').slice(0, 2);
  return letters.toUpperCase();
}

export function useMyTeams(): { teams: MyTeam[]; active: MyTeam | undefined } {
  const app = useAppState();
  const teams: MyTeam[] = [];
  if (app.publicTeam) {
    const name = app.publicTeam.name;
    teams.push({ key: PUBLIC_TEAM, name, initials: initialsOf(name), color: 'sky', where: 'Public leaderboard' });
  }
  for (const league of LEAGUES.filter((l) => app.leagues.includes(l.id))) {
    const t = userTeam(league);
    teams.push({ key: league.id, name: t.name, initials: t.initials, color: t.color, where: league.name, leagueId: league.id });
  }
  const active = teams.find((t) => t.key === app.activeTeam) ?? teams[0];
  return { teams, active };
}
