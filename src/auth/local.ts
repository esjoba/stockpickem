/**
 * Accounts on this device, for development before Supabase is connected.
 * Emails are not sent: the confirmation link is handed back as `devLink`
 * and the check-email screen offers it. The invite code DEMO always works
 * and joins the demo league.
 *
 * Passwords are kept as a salted hash, but a weak one: this store is for
 * trying the app on one device, never for real accounts.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

import type { AuthClient, Invite, Profile } from './types';

const KEY = 'stockpickem:local-auth:v1';

interface Pending {
  token: string;
  email: string;
  kind?: 'signup' | 'link' | 'reset';
  teamName?: string;
  invite?: string;
  passwordHash?: string;
}

interface LocalDb {
  accounts: Profile[];
  pending: Pending[];
  invites: Invite[];
  /** Password hashes by email. */
  passwords?: Record<string, string>;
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

/** FNV-1a over the salted password. Fine for a dev store on one device, nothing more. */
function hash(email: string, password: string): string {
  let h = 0x811c9dc5;
  for (const ch of `stockpickem:${email}:${password}`) {
    h ^= ch.charCodeAt(0);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16);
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

  async signUp({ email, password, teamName, invite }) {
    const found = invite.trim() ? await findInvite(invite) : null;
    const owner = !invite.trim() && (await load()).accounts.length === 0;
    if (!found && !owner) return { ok: false, error: "That invite code doesn't work. Check the link in your invite email." };
    const db = await load();
    const e = normal(email);
    if (db.accounts.some((a) => a.email === e)) {
      return { ok: false, error: 'There is already an account for that email. Sign in instead.' };
    }
    const t = token();
    db.pending = [...db.pending.filter((p) => p.email !== e), { token: t, email: e, kind: 'signup', teamName: teamName.trim(), invite: found?.code, passwordHash: hash(e, password) }];
    await save(db);
    return { ok: true, value: { devLink: `/auth/callback?token=${t}` } };
  },

  async signIn(email, password) {
    const db = await load();
    const e = normal(email);
    const profile = db.accounts.find((a) => a.email === e);
    const stored = db.passwords?.[e];
    if (!profile || !stored || stored !== hash(e, password)) {
      if (db.pending.some((p) => p.email === e && p.kind === 'signup')) {
        return { ok: false, error: 'Confirm your email first: open the link we sent when you signed up.' };
      }
      if (!profile) {
        return { ok: false, error: 'No account uses that email on this device. Until Supabase is connected, accounts stay on the device and browser they were made on.' };
      }
      return { ok: false, error: "That email and password don't match. Try again or reset your password." };
    }
    return { ok: true, value: { profile } };
  },

  async sendSignInLink(email) {
    const db = await load();
    const e = normal(email);
    if (!db.accounts.some((a) => a.email === e)) {
      return { ok: false, error: 'No account uses that email. Ask a player to invite you.' };
    }
    const t = token();
    db.pending = [...db.pending.filter((p) => p.email !== e), { token: t, email: e, kind: 'link' }];
    await save(db);
    return { ok: true, value: { devLink: `/auth/callback?token=${t}` } };
  },

  async completeLink(params) {
    const db = await load();
    const pending = db.pending.find((p) => p.token === params.token && p.kind !== 'reset');
    if (!pending) return { ok: false, error: 'This link has expired or was already used.' };
    db.pending = db.pending.filter((p) => p !== pending);
    let profile = db.accounts.find((a) => a.email === pending.email);
    const isNew = !profile;
    if (!profile) {
      profile = { id: `local-${token()}`, email: pending.email, teamName: pending.teamName ?? 'My Team' };
      db.accounts.push(profile);
    }
    if (pending.passwordHash) db.passwords = { ...db.passwords, [pending.email]: pending.passwordHash };
    await save(db);
    const invite = pending.invite ? ((await findInvite(pending.invite)) ?? undefined) : undefined;
    return { ok: true, value: { profile, isNew, invite } };
  },

  async requestPasswordReset(email) {
    const db = await load();
    const e = normal(email);
    // Same answer either way, as on a real backend; only a known email gets a link.
    if (!db.accounts.some((a) => a.email === e)) return { ok: true, value: {} };
    const t = token();
    db.pending = [...db.pending.filter((p) => !(p.email === e && p.kind === 'reset')), { token: t, email: e, kind: 'reset' }];
    await save(db);
    return { ok: true, value: { devLink: `/reset-password?token=${t}` } };
  },

  async completePasswordReset(params, password) {
    const db = await load();
    const pending = db.pending.find((p) => p.token === params.token && p.kind === 'reset');
    const profile = pending && db.accounts.find((a) => a.email === pending.email);
    if (!pending || !profile) return { ok: false, error: 'This reset link has expired or was already used. Ask for a new one.' };
    db.pending = db.pending.filter((p) => p !== pending);
    db.passwords = { ...db.passwords, [profile.email]: hash(profile.email, password) };
    await save(db);
    return { ok: true, value: { profile } };
  },

  async signOut() {},
  async saveNotifications() {
    return { ok: true, value: undefined };
  },

  // Device accounts have no server to ask, so none of them gets the demo team.
  async demoTeamAccess() {
    return false;
  },

  lookupInvite: findInvite,

  async ownerSignupOpen() {
    return (await load()).accounts.length === 0;
  },

  async createInvite({ from, email, leagueId, leagueName }) {
    const db = await load();
    const code = token().slice(0, 8).toUpperCase();
    db.invites.push({ code, from: from.teamName, email: normal(email), leagueId, leagueName });
    await save(db);
    return { ok: true, value: { code, link: `/invite/${code}` } };
  },
};
