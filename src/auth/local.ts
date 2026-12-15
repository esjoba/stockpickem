/**
 * Accounts on this device, for development before Supabase is connected.
 * Emails are not sent: the confirmation link is handed back as `devLink`
 * and the check-email screen offers it. The invite code DEMO always works
 * and joins the demo league.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

import type { AuthClient, Invite, Profile } from './types';

const KEY = 'stockpickem:local-auth:v1';

interface Pending {
  token: string;
  email: string;
  teamName?: string;
  invite?: string;
}

interface LocalDb {
  accounts: Profile[];
  pending: Pending[];
  invites: Invite[];
}

export const DEMO_INVITE: Invite = {
  code: 'DEMO',
  from: 'Index Huggers',
  leagueId: 'friday-close-club',
  leagueName: 'Friday Close Club',
};

async function load(): Promise<LocalDb> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (raw) return JSON.parse(raw) as LocalDb;
  } catch {
    // Start fresh.
  }
  return { accounts: [], pending: [], invites: [] };
}

async function save(db: LocalDb) {
  await AsyncStorage.setItem(KEY, JSON.stringify(db));
}

function token(): string {
  return Math.random().toString(36).slice(2, 10) + Math.random().toString(36).slice(2, 10);
}

function normal(email: string): string {
  return email.trim().toLowerCase();
}

async function findInvite(code: string): Promise<Invite | null> {
  const clean = code.trim().toUpperCase();
  if (clean === DEMO_INVITE.code) return DEMO_INVITE;
  const db = await load();
  return db.invites.find((i) => i.code === clean) ?? null;
}

export const localAuth: AuthClient = {
  kind: 'local',

  async signUp({ email, teamName, invite }) {
    const found = await findInvite(invite);
    if (!found) return { ok: false, error: "That invite code doesn't work. Check the link in your invite email." };
    const db = await load();
    if (db.accounts.some((a) => a.email === normal(email))) {
      return { ok: false, error: 'There is already an account for that email. Sign in instead.' };
    }
    const t = token();
    db.pending = [...db.pending.filter((p) => p.email !== normal(email)), { token: t, email: normal(email), teamName: teamName.trim(), invite: found.code }];
    await save(db);
    return { ok: true, value: { devLink: `/auth/callback?token=${t}` } };
  },

  async signIn(email) {
    const db = await load();
    if (!db.accounts.some((a) => a.email === normal(email))) {
      return { ok: false, error: 'No account uses that email. Sign up from your invite link.' };
    }
    const t = token();
    db.pending = [...db.pending.filter((p) => p.email !== normal(email)), { token: t, email: normal(email) }];
    await save(db);
    return { ok: true, value: { devLink: `/auth/callback?token=${t}` } };
  },

  async completeLink(params) {
    const db = await load();
    const pending = db.pending.find((p) => p.token === params.token);
    if (!pending) return { ok: false, error: 'This link has expired or was already used.' };
    db.pending = db.pending.filter((p) => p !== pending);
    let profile = db.accounts.find((a) => a.email === pending.email);
    const isNew = !profile;
    if (!profile) {
      profile = { id: `local-${token()}`, email: pending.email, teamName: pending.teamName ?? 'My Team' };
      db.accounts.push(profile);
    }
    await save(db);
    const invite = pending.invite ? ((await findInvite(pending.invite)) ?? undefined) : undefined;
    return { ok: true, value: { profile, isNew, invite } };
  },

  async signOut() {},

  lookupInvite: findInvite,

  async createInvite({ from, email, leagueId, leagueName }) {
    const db = await load();
    const code = token().slice(0, 8).toUpperCase();
    db.invites.push({ code, from: from.teamName, email: normal(email), leagueId, leagueName });
    await save(db);
    return { ok: true, value: { code, link: `/invite/${code}` } };
  },
};
