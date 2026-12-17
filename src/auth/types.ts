/**
 * Accounts. The app talks to this interface only, so the local dev version
 * and the Supabase version are interchangeable.
 *
 * Sign-up is invite only: a player invites someone by email, the invitee
 * signs up from the link with a team name and a password, confirms their
 * email, and lands signed in. After that they sign in with email and
 * password, or ask for a one-time link.
 */

export interface Profile {
  id: string;
  email: string;
  teamName: string;
}

/** Which emails a player wants. Times are Central European, the lineup lock's time zone. */
export interface NotificationPrefs {
  /** An email when another manager proposes a trade. */
  trades: boolean;
  /** An email before lineups lock, if any starter could still change. */
  lineupReminder: boolean;
  /** The reminder's day before the lock. */
  reminderDay: 'saturday' | 'sunday';
  /** The reminder's time, in minutes after midnight. */
  reminderMinute: number;
}

export const DEFAULT_NOTIFICATIONS: NotificationPrefs = { trades: true, lineupReminder: true, reminderDay: 'sunday', reminderMinute: 18 * 60 };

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
  /**
   * Makes the account and sends a confirmation link; it can be used once the
   * link is opened. Where the backend skips confirmation, `profile` is set and
   * the player is signed in straight away.
   */
  signUp(input: { email: string; password: string; teamName: string; invite: string }): Promise<AuthResult<{ devLink?: string; profile?: Profile }>>;
  signIn(email: string, password: string): Promise<AuthResult<{ profile: Profile }>>;
  /** Sends a one-time sign-in link to an existing player, for when they would rather not type a password. */
  sendSignInLink(email: string): Promise<AuthResult<{ devLink?: string }>>;
  /** Finishes sign-up or a link sign-in from the link's query parameters. */
  completeLink(params: Record<string, string | undefined>): Promise<AuthResult<{ profile: Profile; isNew: boolean; invite?: Invite }>>;
  /** Emails a link to choose a new password. Succeeds whether or not the email has an account, so it can't be used to find players. */
  requestPasswordReset(email: string): Promise<AuthResult<{ devLink?: string }>>;
  /** Sets the new password from the reset link's query parameters, and signs in. */
  completePasswordReset(params: Record<string, string | undefined>, password: string): Promise<AuthResult<{ profile: Profile }>>;
  signOut(): Promise<void>;
  lookupInvite(code: string): Promise<Invite | null>;
  /** True while no account exists: the first player signs up without an invite and becomes the owner who invites everyone else. */
  ownerSignupOpen(): Promise<boolean>;
  /** Invites someone by email, to the game or to a league. */
  /** Saves which emails the player wants. Local accounts keep them on the device only. */
  saveNotifications(prefs: NotificationPrefs): Promise<AuthResult>;
  /** Whether the signed-in account may have the demo team. Decided on the server, by an account list in the database. */
  demoTeamAccess(): Promise<boolean>;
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

export const PASSWORD_MIN = 8;

export function passwordProblem(value: string): string | undefined {
  if (value.length < PASSWORD_MIN) return `Use at least ${PASSWORD_MIN} characters.`;
  if (value.trim() !== value) return "Leave out spaces at the start and end.";
  return undefined;
}
