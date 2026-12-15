/**
 * Accounts on Supabase. Sign-up and sign-in are email links (no passwords).
 * The invite code and team name travel as user metadata, and the database
 * refuses a new account without a valid invite (see supabase/migrations).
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

/** Where the email link opens the app: the web origin, or the app's own scheme. */
function callbackUrl(): string {
  if (Platform.OS === 'web' && typeof window !== 'undefined') return `${window.location.origin}/auth/callback`;
  return Linking.createURL('/auth/callback');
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

  return {
    kind: 'supabase',

    async signUp({ email, teamName, invite }) {
      if (!(await lookupInvite(invite))) return { ok: false, error: "That invite code doesn't work. Check the link in your invite email." };
      const { error } = await db.auth.signInWithOtp({
        email,
        options: { shouldCreateUser: true, emailRedirectTo: callbackUrl(), data: { team_name: teamName, invite: invite.trim().toUpperCase() } },
      });
      return error ? { ok: false, error: error.message } : { ok: true, value: {} };
    },

    async signIn(email) {
      const { error } = await db.auth.signInWithOtp({ email, options: { shouldCreateUser: false, emailRedirectTo: callbackUrl() } });
      if (error) return { ok: false, error: /signups not allowed|not found/i.test(error.message) ? 'No account uses that email. Sign up from your invite link.' : error.message };
      return { ok: true, value: {} };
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

    async signOut() {
      await db.auth.signOut();
    },

    lookupInvite,

    async createInvite({ email, leagueId }) {
      const { data, error } = await db.functions.invoke('send-invite', { body: { email, league_id: leagueId } });
      if (error) return { ok: false, error: error.message };
      return { ok: true, value: { code: data.code, link: data.link } };
    },
  };
}
