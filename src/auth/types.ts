/**
 * Accounts. The app talks to this interface only, so the local dev version
 * and the Supabase version are interchangeable.
 *
 * Sign-up is invite only: a player invites someone by email, the invitee
 * signs up from the link with a team name, confirms their email, and lands
 * signed in.
 */

export interface Profile {
  id: string;
  email: string;
  teamName: string;
}

export interface Invite {
  code: string;
  /** The team name of the player who sent it. */
  from: string;
  email?: string;
  /** Set when the invite is to a league, not just to the game. */
  leagueId?: string;
  leagueName?: string;
}

export type AuthResult<T = void> = { ok: true; value: T } | { ok: false; error: string };

export interface AuthClient {
  /** 'local' keeps accounts on this device, for development. */
  kind: 'local' | 'supabase';
  /** Sends a confirmation link. The account exists once the link is opened. */
  signUp(input: { email: string; teamName: string; invite: string }): Promise<AuthResult<{ devLink?: string }>>;
  /** Sends a sign-in link to an existing player. */
  signIn(email: string): Promise<AuthResult<{ devLink?: string }>>;
  /** Finishes sign-up or sign-in from the link's query parameters. */
  completeLink(params: Record<string, string | undefined>): Promise<AuthResult<{ profile: Profile; isNew: boolean; invite?: Invite }>>;
  signOut(): Promise<void>;
  lookupInvite(code: string): Promise<Invite | null>;
  /** Invites someone by email, to the game or to a league. */
  createInvite(input: { from: Profile; email: string; leagueId?: string; leagueName?: string }): Promise<AuthResult<{ code: string; link: string }>>;
}

export function isEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim());
}

export const TEAM_NAME_MIN = 2;
export const TEAM_NAME_MAX = 24;

export function teamNameProblem(value: string): string | undefined {
  const name = value.trim();
  if (name.length < TEAM_NAME_MIN) return 'Give your team a name.';
  if (name.length > TEAM_NAME_MAX) return `Keep it to ${TEAM_NAME_MAX} characters.`;
  return undefined;
}
