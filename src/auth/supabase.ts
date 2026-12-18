/**
 * Accounts on Supabase: email and password, with a confirmation email at
 * sign-up and email links for a forgotten password or a password-free
 * sign-in. The invite code and team name travel as user metadata. The sign-up
 * page asks for a valid invite; the database gives every new account a
 * profile and joins the invite's league (see supabase/migrations).
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import * as Linking from 'expo-linking';
import { Platform } from 'react-native';

import type { AuthClient, Invite, Profile } from './types';

let client: SupabaseClient | undefined;

export function supabase(url: string, anonKey: string): SupabaseClient {
  client ??= createClient(url, anonKey, {
    auth: {
      storage: AsyncStorage,
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
      flowType: 'pkce',
    },
  });
  return client;
}

/** Where an email link opens the app: the web origin, or the app's own scheme. */
function appUrl(path: '/auth/callback' | '/reset-password'): string {
  if (Platform.OS === 'web' && typeof window !== 'undefined') return `${window.location.origin}${path}`;
  return Linking.createURL(path);
}

/** Supabase's messages, in the app's voice. */
function friendly(message: string): string {
  if (/invalid login credentials/i.test(message)) return "That email and password don't match. Try again or reset your password.";
  if (/email not confirmed/i.test(message)) return 'Confirm your email first: open the link we sent when you signed up.';
  if (/already registered|already exists/i.test(message)) return 'There is already an account for that email. Sign in instead.';
  if (/signups not allowed|user not found/i.test(message)) return 'No account uses that email. Ask a player to invite you.';
  if (/rate limit|too many/i.test(message)) return 'Too many tries in a short time. Wait a minute and try again.';
  if (/database error saving new user/i.test(message)) return "That invite doesn't match this email. Use the email your invite went to.";
  if (/password should be|weak password/i.test(message)) return 'Choose a longer password, with at least 8 characters.';
  return message;
}

async function profileFor(db: SupabaseClient, id: string, email: string): Promise<Profile> {
  const { data } = await db.from('profiles').select('team_name').eq('id', id).single();
  return { id, email, teamName: data?.team_name ?? 'My Team' };
}

export function supabaseAuth(url: string, anonKey: string): AuthClient {
  const db = supabase(url, anonKey);

  const lookupInvite = async (code: string): Promise<Invite | null> => {
    const { data } = await db.rpc('lookup_invite', { p_code: code });
    const row = Array.isArray(data) ? data[0] : undefined;
    if (!row) return null;
    return { code: row.code, from: row.from_team, leagueId: row.league_id ?? undefined, leagueName: row.league_name ?? undefined };
  };

  const ownerSignupOpen = async (): Promise<boolean> => {
    const { data, error } = await db.rpc('owner_signup_open');
    return !error && data === true;
  };

  return {
    kind: 'supabase',

    async signUp({ email, password, teamName, invite }) {
      const owner = !invite.trim() && (await ownerSignupOpen());
      if (!owner && !(await lookupInvite(invite))) return { ok: false, error: "That invite code doesn't work. Check the link in your invite email." };
      const { data, error } = await db.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: appUrl('/auth/callback'), data: { team_name: teamName, invite: invite.trim().toUpperCase() } },
      });
      if (error) return { ok: false, error: friendly(error.message) };
      // With email confirmation turned off in Supabase, the account is ready now.
      if (data.session && data.user) return { ok: true, value: { profile: await profileFor(db, data.user.id, data.user.email ?? email) } };
      return { ok: true, value: {} };
    },

    async signIn(email, password) {
      const { data, error } = await db.auth.signInWithPassword({ email, password });
      if (error || !data.user) return { ok: false, error: friendly(error?.message ?? 'Sign-in failed. Try again.') };
      return { ok: true, value: { profile: await profileFor(db, data.user.id, data.user.email ?? email) } };
    },

    async sendSignInLink(email) {
      const { error } = await db.auth.signInWithOtp({ email, options: { shouldCreateUser: false, emailRedirectTo: appUrl('/auth/callback') } });
      return error ? { ok: false, error: friendly(error.message) } : { ok: true, value: {} };
    },

    async requestPasswordReset(email) {
      const { error } = await db.auth.resetPasswordForEmail(email, { redirectTo: appUrl('/reset-password') });
      // Rate limits are worth reporting; anything about the account is not.
      if (error && /rate limit|too many/i.test(error.message)) return { ok: false, error: friendly(error.message) };
      return { ok: true, value: {} };
    },

    async completePasswordReset(params, password) {
      if (params.error_description) return { ok: false, error: params.error_description };
      if (params.code) {
        const { error } = await db.auth.exchangeCodeForSession(params.code);
        if (error) return { ok: false, error: 'This reset link has expired, was already used, or was opened in another browser. Ask for a new one.' };
      }
      const { data, error } = await db.auth.updateUser({ password });
      if (error || !data.user) return { ok: false, error: friendly(error?.message ?? 'Open the reset link from your email again.') };
      return { ok: true, value: { profile: await profileFor(db, data.user.id, data.user.email ?? '') } };
    },

    async completeLink(params) {
      if (params.error_description) return { ok: false, error: params.error_description };
      if (!params.code) return { ok: false, error: 'This link is missing its sign-in code.' };
      const { data, error } = await db.auth.exchangeCodeForSession(params.code);
      if (error || !data.user) return { ok: false, error: error?.message ?? 'This link has expired or was already used.' };
      const user = data.user;
      const profile = await profileFor(db, user.id, user.email ?? '');
      // League membership lives in the database: the invite joined it when the account was made.
      const { data: row } = await db.from('profiles').select('created_at').eq('id', user.id).single();
      const isNew = !!row && Date.now() - new Date(row.created_at).getTime() < 60 * 60 * 1000;
      return { ok: true, value: { profile, isNew } };
    },

    async saveNotifications(prefs) {
      const { data } = await db.auth.getUser();
      if (!data.user) return { ok: false, error: 'Sign in again to save your notifications.' };
      const { error } = await db
        .from('profiles')
        .update({ notify_trades: prefs.trades, notify_lineup: prefs.lineupReminder, lineup_reminder_day: prefs.reminderDay, lineup_reminder_minute: prefs.reminderMinute })
        .eq('id', data.user.id);
      return error ? { ok: false, error: friendly(error.message) } : { ok: true, value: undefined };
    },

    async demoTeamAccess() {
      const { data } = await db.auth.getUser();
      if (!data.user) return false;
      // Row level security only shows the player's own row, if the owner added it.
      const { data: row, error } = await db.from('demo_team_access').select('user_id').eq('user_id', data.user.id).maybeSingle();
      return !error && !!row;
    },

    async signOut() {
      await db.auth.signOut();
    },

    lookupInvite,
    ownerSignupOpen,

    async createInvite({ email, leagueId }) {
      const { data, error } = await db.functions.invoke('send-invite', { body: { email, league_id: leagueId } });
      if (error) return { ok: false, error: error.message };
      return { ok: true, value: { code: data.code, link: data.link } };
    },
  };
}
